import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConsultationCallService } from './consultation-call.service';

// Closes the calls nobody closed (phase2-data-model.md §4, "Gọi điện
// trong phiên"): a tab that went away while ringing, or a consultation
// that ended with a call still open.
//
// A separate cron from ConsultationSchedulerService, which is about the
// consultation's own deadlines and its money; this one only tidies call
// rows and never touches a wallet. The normal case does not wait for it:
// the caller's own screen gives up after CALL_RING_SECONDS and sends the
// hang-up itself.
@Injectable()
export class ConsultationCallSweeperService {
  private readonly logger = new Logger(ConsultationCallSweeperService.name);
  private isRunning = false;

  constructor(private readonly calls: ConsultationCallService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async run(): Promise<void> {
    // A slow run must not overlap the next one.
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      await this.calls.sweep();
    } catch (error) {
      this.logger.error(`Call sweep failed: ${String(error)}`);
    } finally {
      this.isRunning = false;
    }
  }
}
