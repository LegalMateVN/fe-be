import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { NEW_LAWYER_FEE_ENDING_NOTICE_HOURS } from '../lawyer/lawyer-fee.rules';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { RUNNING_SQL } from './fee-promotion.service';

const HOUR_MS = 60 * 60 * 1000;

type Notice = 'joined' | 'ending' | 'ended';

const TYPE_OF: Record<Notice, NotificationType> = {
  joined: NotificationType.FEE_PROMOTION_JOINED,
  ending: NotificationType.FEE_PROMOTION_ENDING,
  ended: NotificationType.FEE_PROMOTION_ENDED,
};

interface ClaimedRow {
  promotionId: number;
  userId: number;
  name: string;
  feePercent: string | number;
  endsAt: Date;
  max: number | null;
}

// Who is in a fee programme, and what they are told (accountant-voucher.md
// § B8 L2). Every minute, like the new-lawyer fee's notices:
// - every-lawyer and practice-area programmes take in the approved lawyers
//   they cover while they run, so a lawyer approved or adding the area
//   later joins too (a list programme's lawyers were written at creation);
// - "you are in" once it runs, "ends in 24 hours", and "ended" when an
//   admin ends it early. Bell, and so the app's push; no email.
// Each notice is claimed by setting its …SentAt in the UPDATE that picks
// the rows, in the transaction that writes the bell rows, so two backends
// can't both send it.
@Injectable()
export class FeePromotionNoticeService {
  private readonly logger = new Logger(FeePromotionNoticeService.name);
  private isRunning = false;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly notificationService: NotificationService,
    private readonly platformSettingsService: PlatformSettingsService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async run(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      await this.sendDue(new Date());
    } catch (error) {
      this.logger.error(`Fee programme notices failed: ${String(error)}`);
    } finally {
      this.isRunning = false;
    }
  }

  // Joins and notices due at `now`; returns how many notices went out.
  async sendDue(now: Date): Promise<number> {
    const { platformFeePercent: standardPercent } =
      await this.platformSettingsService.get();
    // A failed join must not hold back the notices of lawyers already in.
    try {
      const joined = await this.enroll(now, standardPercent);
      if (joined > 0) {
        this.logger.log(`Fee programmes: ${joined} lawyers joined`);
      }
    } catch (error) {
      this.logger.error(`Fee programme joins failed: ${String(error)}`);
    }
    let count = 0;
    for (const notice of ['joined', 'ending', 'ended'] as const) {
      count += await this.dataSource.transaction((manager) =>
        this.claimAndNotify(manager, notice, now, standardPercent),
      );
    }
    return count;
  }

  private async enroll(now: Date, standardPercent: number): Promise<number> {
    // INSERT … RETURNING comes back as the rows alone.
    const rows: unknown[] = await this.dataSource.query(
      `INSERT INTO "LawyerFeePromotionMembers" ("promotionId", "lawyerProfileId")
       SELECT p."id", lp."id"
         FROM "LawyerFeePromotions" p
         JOIN "LawyerProfiles" lp ON lp."verificationStatus" = 'approved'
         JOIN "Users" u ON u."id" = lp."userId" AND u."deletedAt" IS NULL
        WHERE ${RUNNING_SQL('$1')}
          AND p."feePercent" < $2
          AND (p."audience" = 'all'
            OR (p."audience" = 'practice_areas' AND EXISTS (
                  SELECT 1
                    FROM "LawyerFeePromotionPracticeAreas" pa
                    JOIN "LawyerPracticeAreas" la
                      ON la."practiceAreaId" = pa."practiceAreaId"
                   WHERE pa."promotionId" = p."id"
                     AND la."lawyerProfileId" = lp."id")))
       ON CONFLICT DO NOTHING
       RETURNING "promotionId"`,
      [now, standardPercent],
    );
    return rows.length;
  }

  private async claimAndNotify(
    manager: EntityManager,
    notice: Notice,
    now: Date,
    standardPercent: number,
  ): Promise<number> {
    const soon = new Date(
      now.getTime() + NEW_LAWYER_FEE_ENDING_NOTICE_HOURS * HOUR_MS,
    );
    // $1 is now in each; Postgres refuses a parameter a query never uses.
    const { set, where, params } = {
      // Within the last 24 hours the welcome already says when it ends.
      joined: {
        set: `"joinedSentAt" = $1,
              "endingSentAt" = CASE WHEN p."endsAt" <= $3 THEN $1
                                    ELSE m."endingSentAt" END`,
        where: `m."joinedSentAt" IS NULL AND ${RUNNING_SQL('$1')}
                AND p."feePercent" < $2`,
        params: [now, standardPercent, soon],
      },
      ending: {
        set: `"endingSentAt" = $1`,
        where: `m."joinedSentAt" IS NOT NULL AND m."endingSentAt" IS NULL
                AND ${RUNNING_SQL('$1')} AND p."endsAt" <= $2`,
        params: [now, soon],
      },
      // Only to lawyers who were told they are in; a natural end needs no
      // word, the ending notice said when.
      ended: {
        set: `"endedSentAt" = $1`,
        where: `m."joinedSentAt" IS NOT NULL AND m."endedSentAt" IS NULL
                AND p."endedAt" IS NOT NULL`,
        params: [now],
      },
    }[notice];
    const [rows]: [ClaimedRow[], number] = await manager.query(
      `UPDATE "LawyerFeePromotionMembers" m
          SET ${set}
         FROM "LawyerFeePromotions" p, "LawyerProfiles" lp, "Users" u
        WHERE p."id" = m."promotionId"
          AND lp."id" = m."lawyerProfileId"
          AND u."id" = lp."userId"
          AND u."deletedAt" IS NULL
          AND ${where}
        RETURNING m."promotionId", u."id" AS "userId", p."name",
                  p."feePercent", p."endsAt",
                  p."maxConsultationsPerLawyer" AS "max"`,
      params,
    );
    if (rows.length === 0) return 0;

    const byPromotion = new Map<number, ClaimedRow[]>();
    for (const row of rows) {
      byPromotion.set(row.promotionId, [
        ...(byPromotion.get(row.promotionId) ?? []),
        row,
      ]);
    }
    for (const [promotionId, members] of byPromotion) {
      const [first] = members;
      await this.notificationService.notifyUsers(
        members.map((member) => member.userId),
        TYPE_OF[notice],
        {
          promotionId,
          name: first.name,
          percent: Number(first.feePercent),
          standardPercent,
          endsAt: new Date(first.endsAt).toISOString(),
          maxConsultations: first.max,
        },
        manager,
      );
      this.logger.log(
        `Fee programme ${promotionId} notice ${notice}: ${members.length} lawyers`,
      );
    }
    return rows.length;
  }
}
