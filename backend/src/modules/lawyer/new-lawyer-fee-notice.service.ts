import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { MailService, NewLawyerFeeNotice } from '../mail/mail.service';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { User } from '../user/entities/user.entity';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { NEW_LAWYER_FEE_ENDING_NOTICE_HOURS } from './lawyer-fee.rules';

const HOUR_MS = 60 * 60 * 1000;

const TYPE_OF: Record<NewLawyerFeeNotice, NotificationType> = {
  started: NotificationType.NEW_LAWYER_FEE_STARTED,
  ending: NotificationType.NEW_LAWYER_FEE_ENDING,
  ended: NotificationType.NEW_LAWYER_FEE_ENDED,
};

interface ClaimedRow {
  id: number;
  userId: number;
  newLawyerFeePercent: string | number;
  newLawyerFeeEndsAt: Date;
}

interface Sent {
  userId: number;
  percent: number;
  endsAt: Date;
}

// The three notices of the new-lawyer fee (accountant-voucher.md § B8 L1):
// welcome (just after approval), 24 hours left, ended. In the bell (and so
// the app's push) and by email. Checked every minute like the consultation
// reminders; each notice is claimed by setting its …SentAt in the same
// UPDATE that picks the rows, so two backends can't both send it, and the
// bell rows commit with it. Emails go after the commit, best effort.
@Injectable()
export class NewLawyerFeeNoticeService {
  private readonly logger = new Logger(NewLawyerFeeNoticeService.name);
  private isRunning = false;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly notificationService: NotificationService,
    private readonly mailService: MailService,
    private readonly platformSettingsService: PlatformSettingsService,
    private readonly configService: ConfigService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async run(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      await this.sendDue(new Date());
    } catch (error) {
      this.logger.error(`New-lawyer fee notices failed: ${String(error)}`);
    } finally {
      this.isRunning = false;
    }
  }

  // Everything due at `now`; returns how many notices went to the bell.
  async sendDue(now: Date): Promise<number> {
    const { platformFeePercent: standardPercent } =
      await this.platformSettingsService.get();
    let count = 0;
    for (const kind of ['started', 'ending', 'ended'] as const) {
      const sent = await this.claimAndNotify(kind, now, standardPercent);
      count += sent.length;
      await this.email(kind, sent, standardPercent);
    }
    return count;
  }

  private async claimAndNotify(
    kind: NewLawyerFeeNotice,
    now: Date,
    standardPercent: number,
  ): Promise<Sent[]> {
    return this.dataSource.transaction(async (manager) => {
      const qb = manager
        .createQueryBuilder()
        .update(LawyerProfile)
        .where('"newLawyerFeeEndsAt" IS NOT NULL');
      if (kind === 'started') {
        qb.set({ newLawyerFeeStartedSentAt: now })
          .andWhere('"newLawyerFeeStartedSentAt" IS NULL')
          .andWhere('"newLawyerFeeEndsAt" > :now', { now });
      } else if (kind === 'ending') {
        // After the welcome only: both due in one run come in order.
        qb.set({ newLawyerFeeEndingSentAt: now })
          .andWhere('"newLawyerFeeEndingSentAt" IS NULL')
          .andWhere('"newLawyerFeeStartedSentAt" IS NOT NULL')
          .andWhere('"newLawyerFeeEndsAt" > :now', { now })
          .andWhere('"newLawyerFeeEndsAt" <= :soon', {
            soon: new Date(
              now.getTime() + NEW_LAWYER_FEE_ENDING_NOTICE_HOURS * HOUR_MS,
            ),
          });
      } else {
        // An earlier notice not sent by now never goes out: the end one
        // says it all.
        qb.set({
          newLawyerFeeEndedSentAt: now,
          newLawyerFeeStartedSentAt: () =>
            'COALESCE("newLawyerFeeStartedSentAt", :now)',
          newLawyerFeeEndingSentAt: () =>
            'COALESCE("newLawyerFeeEndingSentAt", :now)',
        })
          .andWhere('"newLawyerFeeEndedSentAt" IS NULL')
          .andWhere('"newLawyerFeeEndsAt" <= :now', { now });
      }
      const result = await qb
        .returning([
          'id',
          'userId',
          'newLawyerFeePercent',
          'newLawyerFeeEndsAt',
        ])
        .execute();
      const rows = result.raw as ClaimedRow[];
      if (rows.length === 0) return [];

      // A deleted account reads nothing; a promotion an admin made moot
      // by lowering the standard fee below it is not worth announcing.
      const live = new Set(
        (
          await manager.getRepository(User).find({
            select: { id: true },
            where: { id: In(rows.map((row) => row.userId)) },
          })
        ).map((user) => user.id),
      );
      const sent: Sent[] = [];
      for (const row of rows) {
        const percent = Number(row.newLawyerFeePercent);
        if (!live.has(row.userId) || percent >= standardPercent) continue;
        const endsAt = new Date(row.newLawyerFeeEndsAt);
        await this.notificationService.create(
          row.userId,
          TYPE_OF[kind],
          { percent, standardPercent, endsAt: endsAt.toISOString() },
          manager,
        );
        sent.push({ userId: row.userId, percent, endsAt });
      }
      this.logger.log(
        `New-lawyer fee notice ${kind}: ${sent.length} sent, profiles ${rows
          .map((row) => row.id)
          .join(', ')}`,
      );
      return sent;
    });
  }

  private async email(
    kind: NewLawyerFeeNotice,
    sent: Sent[],
    standardPercent: number,
  ): Promise<void> {
    if (sent.length === 0) return;
    const users = await this.dataSource.getRepository(User).find({
      select: { id: true, email: true, name: true },
      where: { id: In(sent.map((row) => row.userId)) },
    });
    const byId = new Map(users.map((user) => [user.id, user]));
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3001';
    for (const row of sent) {
      const user = byId.get(row.userId);
      if (!user) continue;
      try {
        await this.mailService.sendNewLawyerFeeNotice(user.email, {
          kind,
          recipientName: user.name,
          percent: row.percent,
          standardPercent,
          endsAt: row.endsAt,
          link: `${frontendUrl}/lawyer/services`,
        });
      } catch (error) {
        this.logger.error(
          `New-lawyer fee email (${kind}) to user id=${row.userId} failed: ${String(error)}`,
        );
      }
    }
  }
}
