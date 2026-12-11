import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { t } from 'src/i18n/messages';
import { EntityManager, Repository } from 'typeorm';
import {
  Consultation,
  paidAmountOf,
} from '../consultation/entities/consultation.entity';
import { ConsultationEvent } from '../consultation/entities/consultation-event.entity';
import {
  ConsultationEventType,
  ConsultationStatus,
  SettlementStatus,
} from '../consultation/enums/consultation.enums';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { UserVoucherService } from '../promotion/user-voucher.service';
import { WalletService } from '../wallet/wallet.service';

// What a forced deletion cancels: a consultation that hasn't finished, so
// its price is still held in ESCROW and the client is owed it back.
const CANCELLABLE_STATUSES = [
  ConsultationStatus.REQUESTED,
  ConsultationStatus.CONFIRMED,
  ConsultationStatus.IN_PROGRESS,
  ConsultationStatus.AWAITING_SUMMARY,
];

// Clears the consultations a force-deleted account leaves behind
// (phase2-data-model.md §7): each one is cancelled and refunded in full,
// the way the client's own cancellation would, and the other side is told.
//
// The ordinary cancellation is ConsultationLifecycleService.cancel, but
// ConsultationModule imports UserModule (for avatar URLs), so this module
// can't import it back. Same answer as AccountDeletionGuard: work off the
// entities, and leave the money to WalletService.
@Injectable()
export class AccountDeletionCancellations {
  private readonly logger = new Logger(AccountDeletionCancellations.name);

  constructor(
    @InjectRepository(Consultation)
    private readonly consultationRepository: Repository<Consultation>,
    private readonly walletService: WalletService,
    private readonly notificationService: NotificationService,
    private readonly userVoucherService: UserVoucherService,
  ) {}

  // A dispute is money already released and being argued over (step 7), so
  // it is not something a deletion may sweep away.
  async countDisputes(userId: number): Promise<number> {
    const [asClient, asLawyer] = await Promise.all([
      this.consultationRepository.countBy({
        userId,
        status: ConsultationStatus.DISPUTED,
      }),
      this.consultationRepository.count({
        where: {
          lawyerProfile: { userId },
          status: ConsultationStatus.DISPUTED,
        },
      }),
    ]);
    return asClient + asLawyer;
  }

  // Cancels every unfinished consultation of the account, on whichever
  // side it is on, and returns how many were cancelled. Runs inside the
  // caller's transaction so a deletion either clears them all or none.
  async cancelAll(
    manager: EntityManager,
    userId: number,
    adminId: number,
  ): Promise<number> {
    const reason = t('user.forceDeleteCancelReason');
    let cancelled = 0;
    for (const consultation of await this.findCancellable(manager, userId)) {
      // The status in the WHERE is what makes this safe against the cron
      // or the other side acting at the same moment.
      const { affected } = await manager
        .createQueryBuilder()
        .update(Consultation)
        .set({
          status: ConsultationStatus.CANCELLED,
          settlementStatus: SettlementStatus.REFUNDED,
          cancelledById: adminId,
          cancelReason: reason,
          statusChangedAt: () => 'now()',
        })
        .where('id = :id AND status = :from', {
          id: consultation.id,
          from: consultation.status,
        })
        .execute();
      if (!affected) continue;

      await manager.insert(ConsultationEvent, {
        consultationId: consultation.id,
        type: ConsultationEventType.STATUS_CHANGED,
        actorId: adminId,
        metadata: {
          from: consultation.status,
          to: ConsultationStatus.CANCELLED,
        },
      });
      // Only an unfinished consultation holds money, and only if it was
      // booked through the ledger (demo rows from before step 4b were not).
      if (consultation.settlementStatus === SettlementStatus.HELD) {
        await this.walletService.refundConsultation(manager, {
          consultationId: consultation.id,
          userId: consultation.userId,
          amount: paidAmountOf(consultation),
          subsidy: consultation.discountAmount,
        });
        // A voucher goes back to the client like on any refund (the
        // deleted account's own one only ever expires with its campaign).
        await this.userVoucherService.giveBack(manager, {
          consultationId: consultation.id,
          userVoucherId: consultation.userVoucherId,
          discountAmount: consultation.discountAmount,
        });
      }
      await this.notifyCounterpart(manager, consultation, userId, reason);
      cancelled += 1;
    }
    if (cancelled > 0) {
      this.logger.log(
        `Cancelled ${cancelled} consultation(s) of force-deleted user id=${userId}`,
      );
    }
    return cancelled;
  }

  // withDeleted because the account is already soft-deleted by the time
  // this runs: without it TypeORM drops the row through the join on Users
  // (see the note in CLAUDE.md).
  private findCancellable(
    manager: EntityManager,
    userId: number,
  ): Promise<Consultation[]> {
    return manager
      .createQueryBuilder(Consultation, 'consultation')
      .withDeleted()
      .innerJoinAndSelect('consultation.lawyerProfile', 'lawyerProfile')
      .innerJoinAndSelect('lawyerProfile.user', 'lawyer')
      .innerJoinAndSelect('consultation.user', 'client')
      .where('consultation.status IN (:...statuses)', {
        statuses: CANCELLABLE_STATUSES,
      })
      .andWhere(
        '(consultation.userId = :userId OR lawyerProfile.userId = :userId)',
        { userId },
      )
      .orderBy('consultation.id', 'ASC')
      .getMany();
  }

  // Whoever is left: the client when a lawyer is deleted, the lawyer when a
  // client is. The deleted account itself gets nothing — it is gone.
  private notifyCounterpart(
    manager: EntityManager,
    consultation: Consultation,
    deletedUserId: number,
    reason: string,
  ): Promise<void> {
    const lawyer = consultation.lawyerProfile.user;
    const clientWasDeleted = consultation.userId === deletedUserId;
    return this.notificationService.create(
      clientWasDeleted ? lawyer.id : consultation.userId,
      NotificationType.CONSULTATION_CANCELLED,
      {
        consultationSlug: consultation.slug,
        serviceName: consultation.serviceName,
        startAt: consultation.startAt.toISOString(),
        name: clientWasDeleted ? consultation.user.name : lawyer.name,
        reason,
        // So it reads as LegalMateVN's doing, not the other side's.
        byAdmin: 1,
        ...(clientWasDeleted ? {} : { amount: paidAmountOf(consultation) }),
      },
      manager,
    );
  }
}
