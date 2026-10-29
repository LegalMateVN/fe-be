import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Cron } from '@nestjs/schedule';
import { Model } from 'mongoose';
import { ConsultationAttachmentService } from './consultation-attachment.service';
import {
  getMessageRetentionDays,
  getRetentionCutoff,
} from './message-retention';
import { ConsultationMessage } from './schemas/consultation-message.schema';

// Deleted in batches so one night's run can't hold the collection for
// long; whatever is left goes tomorrow.
const BATCH = 500;

// Deletes consultation messages once their retention is up
// (phase2-data-model.md §7). The thread (`Conversations`) and the
// consultation itself stay: those are the record of who advised whom and
// what was paid, and the ledger has its own retention. Only what was said
// goes.
//
// Runs at 3am like the account purge, so the two clean-ups are in the same
// quiet window.
@Injectable()
export class MessageRetentionService {
  private readonly logger = new Logger(MessageRetentionService.name);
  private isRunning = false;

  constructor(
    @InjectModel(ConsultationMessage.name)
    private readonly messages: Model<ConsultationMessage>,
    private readonly attachments: ConsultationAttachmentService,
    private readonly configService: ConfigService,
  ) {}

  @Cron('0 3 * * *')
  async run(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      const deleted = await this.purge(new Date());
      if (deleted > 0) {
        this.logger.log(`Deleted ${deleted} message(s) past their retention`);
      }
    } catch (error) {
      this.logger.error(`Message retention run failed: ${String(error)}`);
    } finally {
      this.isRunning = false;
    }
  }

  // Returns how many messages were deleted. `now` is a parameter so a test
  // does not have to wait three years.
  async purge(now: Date): Promise<number> {
    const retentionDays = getMessageRetentionDays(this.configService);
    const cutoff = getRetentionCutoff(now, retentionDays);
    let deleted = 0;
    for (;;) {
      const batch = await this.messages
        .find({ createdAt: { $lt: cutoff } }, { _id: 1, attachments: 1 })
        .limit(BATCH)
        .exec();
      if (batch.length === 0) return deleted;
      // The files go before the documents that point at them: a file left
      // behind would be unreachable but still stored, while a document
      // left behind is simply retried on the next run.
      await this.attachments.removeObjects(
        batch.flatMap((message) =>
          (message.attachments ?? []).map((attachment) => attachment.objectKey),
        ),
      );
      const result = await this.messages.deleteMany({
        _id: { $in: batch.map((message) => message._id) },
      });
      deleted += result.deletedCount ?? 0;
      if (batch.length < BATCH) return deleted;
    }
  }
}
