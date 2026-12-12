import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Paginated, PageOptionsDto, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AuditLogService, SYSTEM_ACTOR } from '../audit-log/audit-log.service';
import {
  AuditAction,
  AuditTargetType,
} from '../audit-log/enums/audit-log.enums';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { User } from '../user/entities/user.entity';
import { WalletService } from '../wallet/wallet.service';
import { BankAccountService } from './bank-account.service';
import {
  CreateWithdrawalDto,
  PayWithdrawalDto,
  RejectWithdrawalDto,
  WithdrawalQueryDto,
} from './dto/withdrawal.dto';
import { BankAccount } from './entities/bank-account.entity';
import { WithdrawalRequest } from './entities/withdrawal-request.entity';
import { PayoutMethod, WithdrawalStatus } from './enums/withdrawal.enums';
import { bankBin } from './gateways/bank-bin';
import {
  PAYOUT_GATEWAY,
  PayoutUnknownError,
  PayoutUnsentError,
} from './gateways/payout-gateway';
// Type-only: a decorated constructor signature may not import its types
// as values while isolatedModules and emitDecoratorMetadata are on.
import type { PayoutGateway, PayoutState } from './gateways/payout-gateway';
import {
  AdminWithdrawalResponse,
  toAdminWithdrawalResponse,
  toBankSnapshot,
  toWithdrawalResponse,
  WithdrawalOptions,
  WithdrawalResponse,
} from './withdrawal.mapper';
import {
  findWithdrawalAmountViolation,
  payoutDescription,
  remainingDailyAllowance,
  vietnamDayRange,
  withdrawalCode,
  WithdrawalLimits,
} from './withdrawal.rules';

// How a payout is sent beyond the single-request button: as part of a
// batch the accountant sent together (accountant-voucher.md § A4.1), whose
// PayOS balance was already checked for all of them at once.
export interface SendPayoutOptions {
  batchId?: number | null;
  balanceChecked?: boolean;
}

// How long a payout PayOS claims not to have may still turn up. Shorter
// than this and a slow create could be read as "never sent", which would
// invite a second payout for the same money.
const PAYOUT_UNSENT_GRACE_MS = 2 * 60_000;

// Paying a wallet out to a bank account (phase2-data-model.md §3.3, §6).
// Asking for money moves it into ESCROW at once, so it can't be spent or
// withdrawn twice while an admin looks at the request; the transfer itself
// happens at the bank and the admin records it here. Every state change
// goes through moveOutOfPending, which only ever turns a row that is still
// `pending` into an end state — so two admins (or an admin and the owner
// cancelling) racing can't refund and pay out the same money.
@Injectable()
export class WithdrawalService {
  private readonly logger = new Logger(WithdrawalService.name);

  constructor(
    @InjectRepository(WithdrawalRequest)
    private readonly repository: Repository<WithdrawalRequest>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly bankAccountService: BankAccountService,
    private readonly walletService: WalletService,
    private readonly notificationService: NotificationService,
    private readonly platformSettingsService: PlatformSettingsService,
    private readonly auditLog: AuditLogService,
    @Inject(PAYOUT_GATEWAY) private readonly payouts: PayoutGateway,
  ) {}

  // What the withdrawal form needs to show its limits before anything is
  // typed.
  async getOptions(userId: number): Promise<WithdrawalOptions> {
    const limits = await this.getLimits();
    const requestedToday = await this.requestedToday(
      this.dataSource.manager,
      userId,
    );
    const { balance } = await this.walletService.getSummary(userId);
    return {
      minAmount: limits.minWithdrawalAmount,
      dailyLimit: limits.dailyWithdrawalLimit,
      remainingToday: remainingDailyAllowance(requestedToday, limits),
      availableBalance: balance,
    };
  }

  // The same rules create() applies, without moving any money: whether the
  // request would go through right now. WithdrawalCodeService asks before
  // mailing a code, so nobody waits for a code that can only be refused.
  // create() still decides — the balance can change in between.
  async assertCanRequest(
    userId: number,
    dto: CreateWithdrawalDto,
  ): Promise<BankAccount> {
    const limits = await this.getLimits();
    const account = await this.checkRequest(
      this.dataSource.manager,
      userId,
      dto,
      limits,
    );
    const { balance } = await this.walletService.getSummary(userId);
    if (balance < dto.amount + WITHDRAWAL_FEE) {
      throw new BadRequestException(t('wallet.insufficientBalance'));
    }
    return account;
  }

  // The request and its hold commit together, so a hold that doesn't fit
  // the balance leaves no request behind. Reached over HTTP only through
  // WithdrawalCodeService.confirm, once the emailed code matched.
  async create(
    userId: number,
    dto: CreateWithdrawalDto,
  ): Promise<WithdrawalResponse> {
    const limits = await this.getLimits();
    const request = await this.dataSource.transaction(async (manager) => {
      const account = await this.checkRequest(manager, userId, dto, limits);

      const saved = await manager.save(
        manager.create(WithdrawalRequest, {
          userId,
          bankAccountId: account.id,
          amount: dto.amount,
          feeAmount: WITHDRAWAL_FEE,
          bankSnapshot: toBankSnapshot(account),
        }),
      );
      await this.walletService.holdForWithdrawal(manager, {
        withdrawalId: saved.id,
        userId,
        amount: saved.amount,
        feeAmount: saved.feeAmount,
      });
      // The payout queue is a screen the accountant has to think to open, so
      // the bell is what makes a waiting request visible at all.
      await this.notificationService.notifyFinanceStaff(
        NotificationType.WITHDRAWAL_REQUESTED,
        {
          withdrawalId: saved.id,
          amount: saved.amount,
          name: await ownerName(manager, userId),
        },
        manager,
      );
      return saved;
    });
    this.logger.log(
      `Withdrawal ${request.id} requested: user id=${userId}, ${request.amount}`,
    );
    return toWithdrawalResponse(request);
  }

  // The owner's account, and the amount against the limits. The day's total
  // only concerns this owner's own rows; the balance itself is checked by
  // the hold, under a wallet lock.
  private async checkRequest(
    manager: EntityManager,
    userId: number,
    dto: CreateWithdrawalDto,
    limits: WithdrawalLimits,
  ): Promise<BankAccount> {
    const account = await this.bankAccountService.findOwnedOrThrow(
      manager,
      userId,
      dto.bankAccountId,
    );
    const requestedToday = await this.requestedToday(manager, userId);
    const violation = findWithdrawalAmountViolation(
      dto.amount,
      requestedToday,
      limits,
    );
    if (violation) throw new BadRequestException(amountMessage(violation));
    return account;
  }

  async findAllForUser(
    userId: number,
    pageOptions: PageOptionsDto,
  ): Promise<Paginated<WithdrawalResponse>> {
    const qb = this.repository
      .createQueryBuilder('request')
      .where('request.userId = :userId', { userId })
      .orderBy('request.createdAt', 'DESC')
      .addOrderBy('request.id', 'DESC');
    const { items, meta } = await paginate(qb, pageOptions);
    return { items: items.map(toWithdrawalResponse), meta };
  }

  // The owner changed their mind before an admin got to it.
  async cancel(userId: number, id: number): Promise<WithdrawalResponse> {
    const request = await this.moveOutOfPending(
      id,
      WithdrawalStatus.CANCELLED,
      {},
      async (manager, locked) => {
        if (locked.userId !== userId) {
          throw new NotFoundException(t('withdrawal.notFound'));
        }
        await this.walletService.refundWithdrawal(manager, {
          withdrawalId: locked.id,
          userId: locked.userId,
          amount: locked.amount,
          feeAmount: locked.feeAmount,
        });
      },
    );
    this.logger.log(`Withdrawal ${id} cancelled by its owner`);
    return toWithdrawalResponse(request);
  }

  // ── Admin ──────────────────────────────────────────────────────────────

  async findAllForAdmin(
    query: WithdrawalQueryDto,
  ): Promise<Paginated<AdminWithdrawalResponse>> {
    const qb = this.repository
      .createQueryBuilder('request')
      .innerJoinAndSelect('request.user', 'user')
      .leftJoinAndSelect('request.payoutBatch', 'payoutBatch')
      // Waiting ones first — the queue is the point of this screen. The
      // Postgres enum is declared pending-first, so sorting by the column
      // gives that for free (a raw CASE would break the paginated join).
      .orderBy('request.status', 'ASC')
      .addOrderBy('request.createdAt', 'DESC')
      .addOrderBy('request.id', 'DESC');
    if (query.status) {
      qb.where('request.status = :status', { status: query.status });
    }
    const { items, meta } = await paginate(qb, query);
    return { items: items.map(toAdminWithdrawalResponse), meta };
  }

  // The admin transferred the money at the bank and types in its reference;
  // the held money leaves ESCROW for good.
  async pay(
    id: number,
    adminId: number,
    dto: PayWithdrawalDto,
  ): Promise<AdminWithdrawalResponse> {
    const request = await this.moveOutOfPending(
      id,
      WithdrawalStatus.PAID,
      {
        payoutReference: dto.payoutReference,
        adminNote: dto.adminNote ?? null,
        processedById: adminId,
        // Paid at the bank, whatever was tried before: this is the attempt
        // that moved the money (§ A4.5).
        payoutMethod: PayoutMethod.MANUAL,
        payoutBatchId: null,
      },
      async (manager, locked) => {
        await this.walletService.payoutWithdrawal(
          manager,
          {
            withdrawalId: locked.id,
            userId: locked.userId,
            amount: locked.amount,
            feeAmount: locked.feeAmount,
          },
          adminId,
        );
        await this.notificationService.create(
          locked.userId,
          NotificationType.WITHDRAWAL_PAID,
          { amount: locked.amount, reference: dto.payoutReference },
          manager,
        );
        await this.auditLog.record(manager, {
          actor: adminId,
          action: AuditAction.WITHDRAWAL_PAID_MANUAL,
          targetType: AuditTargetType.WITHDRAWAL,
          targetId: locked.id,
          data: {
            amount: locked.amount,
            feeAmount: locked.feeAmount,
            from: locked.status,
            to: WithdrawalStatus.PAID,
            payoutReference: dto.payoutReference,
            note: dto.adminNote ?? null,
          },
        });
      },
    );
    this.logger.log(
      `Withdrawal ${id} paid by admin id=${adminId}: ${request.amount}`,
    );
    return this.withUser(request);
  }

  // ── Paying out through PayOS (§3.3, "Chi hộ tự động") ──────────────────

  // Whether the admin screen may offer the button at all.
  payoutsAvailable(): boolean {
    return this.payouts.isConfigured();
  }

  // The admin still decides; this only replaces opening a banking app.
  //
  // The row is moved to `processing` and committed BEFORE the order is
  // sent: if this process dies mid-call, the request is found in
  // `processing` and the reconcile pass asks PayOS what happened. The
  // reverse order could lose a payout that was really made.
  async sendPayout(
    id: number,
    adminId: number,
    options: SendPayoutOptions = {},
  ): Promise<AdminWithdrawalResponse> {
    const prepared = await this.preparePayout(id, adminId, options);
    let state: PayoutState;
    try {
      state = await this.payouts.send({
        referenceId: withdrawalCode(prepared.id),
        idempotencyKey: prepared.payoutIdempotencyKey!,
        amount: prepared.amount,
        description: payoutDescription(prepared.id),
        bankBin: bankBin(prepared.bankSnapshot.bankCode)!,
        accountNumber: prepared.bankSnapshot.accountNumber,
      });
    } catch (error) {
      if (error instanceof PayoutUnsentError) {
        // PayOS read the order and refused it: nothing was sent, so the
        // request goes back in the queue with the reason.
        this.logger.warn(`Withdrawal ${id} payout refused: ${error.message}`);
        return this.withUser(await this.failPayout(id, error.message));
      }
      // Anything else leaves it in `processing` on purpose: PayOS may have
      // taken the order, and paying twice is the one thing that must never
      // happen.
      this.logger.error(
        `Withdrawal ${id} payout unresolved, left to the reconcile pass: ${
          error instanceof PayoutUnknownError ? error.message : String(error)
        }`,
      );
      return this.withUser(await this.findOrThrow(id));
    }
    return this.withUser(await this.applyPayoutState(id, state));
  }

  // Every payout still out at PayOS, asked about one at a time. Each is its
  // own transaction and one failure doesn't stop the others.
  async reconcilePayouts(now = new Date()): Promise<void> {
    if (!this.payouts.isConfigured()) return;
    // Only what went to PayOS: a batch paid by hand is `processing` too
    // while the accountant makes the transfers (§ A4.2).
    const waiting = await this.repository.find({
      where: {
        status: WithdrawalStatus.PROCESSING,
        payoutMethod: PayoutMethod.PAYOS,
      },
      order: { payoutSentAt: 'ASC' },
    });
    for (const request of waiting) {
      try {
        const state = await this.payouts.query({
          payoutId: request.payoutId,
          referenceId: withdrawalCode(request.id),
        });
        if (state) {
          await this.applyPayoutState(request.id, state);
          continue;
        }
        // PayOS has no such payout. Only trusted after a grace period: a
        // payout created seconds ago may simply not be listed yet, and
        // calling it unsent too early would put it back in the queue for
        // an admin to send a second time.
        const sentAt = request.payoutSentAt?.getTime() ?? 0;
        if (now.getTime() - sentAt < PAYOUT_UNSENT_GRACE_MS) continue;
        await this.failPayout(request.id, t('withdrawal.payoutNotFound'));
      } catch (error) {
        this.logger.warn(
          `Could not reconcile withdrawal ${request.id}: ${String(error)}`,
        );
      }
    }
  }

  // Locks the row, checks it can be paid automatically, and marks it as
  // out at PayOS. The idempotency key is generated once and kept, so every
  // later attempt sends the same key.
  private async preparePayout(
    id: number,
    adminId: number,
    options: SendPayoutOptions,
  ): Promise<WithdrawalRequest> {
    if (!this.payouts.isConfigured()) {
      throw new BadRequestException(t('withdrawal.payoutNotConfigured'));
    }
    const request = await this.findOrThrow(id);
    if (!bankBin(request.bankSnapshot.bankCode)) {
      throw new BadRequestException(t('withdrawal.payoutBankUnsupported'));
    }
    if (!options.balanceChecked) {
      const balance = await this.payouts.availableBalance();
      if (balance !== null && balance < request.amount + request.feeAmount) {
        throw new BadRequestException(t('withdrawal.payoutBalanceTooLow'));
      }
    }
    return this.dataSource.transaction(async (manager) => {
      const locked = await lockRequest(manager, id);
      if (locked.status !== WithdrawalStatus.PENDING) {
        throw new BadRequestException(t('withdrawal.notPending'));
      }
      Object.assign(locked, {
        status: WithdrawalStatus.PROCESSING,
        payoutIdempotencyKey: locked.payoutIdempotencyKey ?? randomUUID(),
        payoutSentAt: new Date(),
        payoutError: null,
        processedById: adminId,
        payoutMethod: PayoutMethod.PAYOS,
        payoutBatchId: options.batchId ?? null,
      });
      await this.auditLog.record(manager, {
        actor: adminId,
        action: AuditAction.WITHDRAWAL_PAYOUT_SENT,
        targetType: AuditTargetType.WITHDRAWAL,
        targetId: locked.id,
        batchId: locked.payoutBatchId,
        data: {
          amount: locked.amount,
          feeAmount: locked.feeAmount,
          from: WithdrawalStatus.PENDING,
          to: WithdrawalStatus.PROCESSING,
          transferNote: payoutDescription(locked.id),
        },
      });
      return manager.save(locked);
    });
  }

  // What PayOS said, written down once. Guarded on the row still being
  // `processing`, so the admin's own call and the reconcile pass cannot
  // both pay the same request out.
  private async applyPayoutState(
    id: number,
    state: PayoutState,
  ): Promise<WithdrawalRequest> {
    return this.dataSource.transaction(async (manager) => {
      const locked = await lockRequest(manager, id);
      if (locked.status !== WithdrawalStatus.PROCESSING) return locked;
      Object.assign(locked, {
        payoutId: state.payoutId ?? locked.payoutId,
        payoutState: state.providerState,
      });
      if (state.outcome === 'pending') return manager.save(locked);

      if (state.outcome === 'failed') {
        // The money never left ESCROW, so the request simply goes back in
        // the queue with the reason: a failure is nearly always a wrong
        // account number, which a person has to look at — hence the bell.
        const reason = state.error ?? t('withdrawal.payoutFailed');
        Object.assign(locked, {
          status: WithdrawalStatus.PENDING,
          payoutError: reason,
        });
        await this.notifyPayoutFailed(manager, locked, reason);
        await this.recordPayoutFailed(manager, locked, reason);
        return manager.save(locked);
      }

      await this.walletService.payoutWithdrawal(
        manager,
        {
          withdrawalId: locked.id,
          userId: locked.userId,
          amount: locked.amount,
          feeAmount: locked.feeAmount,
        },
        locked.processedById,
      );
      const reference = state.reference ?? state.payoutId ?? '';
      await this.notificationService.create(
        locked.userId,
        NotificationType.WITHDRAWAL_PAID,
        { amount: locked.amount, reference },
        manager,
      );
      Object.assign(locked, {
        status: WithdrawalStatus.PAID,
        payoutReference: reference,
        payoutError: null,
        processedAt: new Date(),
      });
      await this.auditLog.record(manager, {
        actor: SYSTEM_ACTOR,
        action: AuditAction.WITHDRAWAL_PAYOUT_SUCCEEDED,
        targetType: AuditTargetType.WITHDRAWAL,
        targetId: locked.id,
        batchId: locked.payoutBatchId,
        data: {
          amount: locked.amount,
          from: WithdrawalStatus.PROCESSING,
          to: WithdrawalStatus.PAID,
          payoutReference: reference,
          payoutId: locked.payoutId,
          providerState: state.providerState ?? null,
        },
      });
      this.logger.log(`Withdrawal ${locked.id} paid by PayOS: ${reference}`);
      return manager.save(locked);
    });
  }

  // Back to the queue with a reason, from `processing` only.
  private async failPayout(
    id: number,
    reason: string,
  ): Promise<WithdrawalRequest> {
    return this.dataSource.transaction(async (manager) => {
      const locked = await lockRequest(manager, id);
      if (locked.status !== WithdrawalStatus.PROCESSING) return locked;
      Object.assign(locked, {
        status: WithdrawalStatus.PENDING,
        payoutError: reason,
      });
      await this.notifyPayoutFailed(manager, locked, reason);
      await this.recordPayoutFailed(manager, locked, reason);
      return manager.save(locked);
    });
  }

  // PayOS refused the order or never got it: logged as the system's doing,
  // since no person decided it (accountant-voucher.md § A3).
  private async recordPayoutFailed(
    manager: EntityManager,
    request: WithdrawalRequest,
    reason: string,
  ): Promise<void> {
    await this.auditLog.record(manager, {
      actor: SYSTEM_ACTOR,
      action: AuditAction.WITHDRAWAL_PAYOUT_FAILED,
      targetType: AuditTargetType.WITHDRAWAL,
      targetId: request.id,
      batchId: request.payoutBatchId,
      data: {
        amount: request.amount,
        from: WithdrawalStatus.PROCESSING,
        to: WithdrawalStatus.PENDING,
        reason,
        payoutId: request.payoutId ?? null,
        providerState: request.payoutState ?? null,
      },
    });
  }

  // One bell per failed payout, to the accountant and the admin: the
  // request is back in the queue and only a person can decide whether to
  // try again. The owner is told too, with the reason: their request waits
  // again, and a wrong account number is theirs to fix.
  private async notifyPayoutFailed(
    manager: EntityManager,
    request: WithdrawalRequest,
    reason: string,
  ): Promise<void> {
    await this.notificationService.create(
      request.userId,
      NotificationType.WITHDRAWAL_TRANSFER_FAILED,
      { amount: request.amount, reason },
      manager,
    );
    await this.notificationService.notifyFinanceStaff(
      NotificationType.WITHDRAWAL_PAYOUT_FAILED,
      {
        withdrawalId: request.id,
        amount: request.amount,
        name: await ownerName(manager, request.userId),
        reason,
      },
      manager,
    );
  }

  private async findOrThrow(id: number): Promise<WithdrawalRequest> {
    const request = await this.repository.findOne({ where: { id } });
    if (!request) throw new NotFoundException(t('withdrawal.notFound'));
    return request;
  }

  // Refused: the money goes straight back to the owner's balance.
  async reject(
    id: number,
    adminId: number,
    dto: RejectWithdrawalDto,
  ): Promise<AdminWithdrawalResponse> {
    const request = await this.moveOutOfPending(
      id,
      WithdrawalStatus.REJECTED,
      { adminNote: dto.adminNote, processedById: adminId },
      async (manager, locked) => {
        await this.walletService.refundWithdrawal(manager, {
          withdrawalId: locked.id,
          userId: locked.userId,
          amount: locked.amount,
          feeAmount: locked.feeAmount,
        });
        await this.notificationService.create(
          locked.userId,
          NotificationType.WITHDRAWAL_REJECTED,
          { amount: locked.amount, reason: dto.adminNote },
          manager,
        );
        await this.auditLog.record(manager, {
          actor: adminId,
          action: AuditAction.WITHDRAWAL_REJECTED,
          targetType: AuditTargetType.WITHDRAWAL,
          targetId: locked.id,
          data: {
            amount: locked.amount,
            feeAmount: locked.feeAmount,
            from: locked.status,
            to: WithdrawalStatus.REJECTED,
            reason: dto.adminNote,
          },
        });
      },
    );
    this.logger.log(`Withdrawal ${id} rejected by admin id=${adminId}`);
    return this.withUser(request);
  }

  // ── Shared ─────────────────────────────────────────────────────────────

  // The one place a request leaves `pending`. Under a row lock, and only
  // from `pending`, so the money moves exactly once however many admins (or
  // the owner) act at the same time.
  private async moveOutOfPending(
    id: number,
    status: WithdrawalStatus,
    changes: Partial<WithdrawalRequest>,
    move: (manager: EntityManager, locked: WithdrawalRequest) => Promise<void>,
  ): Promise<WithdrawalRequest> {
    return this.dataSource.transaction(async (manager) => {
      const locked = await manager
        .createQueryBuilder(WithdrawalRequest, 'request')
        .setLock('pessimistic_write')
        .where('request.id = :id', { id })
        .getOne();
      if (!locked) throw new NotFoundException(t('withdrawal.notFound'));
      if (locked.status !== WithdrawalStatus.PENDING) {
        throw new BadRequestException(t('withdrawal.notPending'));
      }
      await move(manager, locked);
      Object.assign(locked, changes, {
        status,
        processedAt: new Date(),
      });
      return manager.save(locked);
    });
  }

  // Today's requests that still hold the owner's money. A rejected or
  // cancelled one gave it back, so it doesn't count against the limit.
  private async requestedToday(
    manager: EntityManager,
    userId: number,
  ): Promise<number> {
    const { start, end } = vietnamDayRange(new Date());
    const row = await manager
      .createQueryBuilder(WithdrawalRequest, 'request')
      .select('COALESCE(SUM(request.amount), 0)', 'sum')
      .where('request.userId = :userId', { userId })
      .andWhere('request.status IN (:...statuses)', {
        statuses: [WithdrawalStatus.PENDING, WithdrawalStatus.PAID],
      })
      .andWhere('request.createdAt >= :start AND request.createdAt < :end', {
        start,
        end,
      })
      .getRawOne<{ sum: string }>();
    return Number(row?.sum ?? 0);
  }

  private async getLimits(): Promise<WithdrawalLimits> {
    const settings = await this.platformSettingsService.get();
    return {
      minWithdrawalAmount: settings.minWithdrawalAmount,
      dailyWithdrawalLimit: settings.dailyWithdrawalLimit,
    };
  }

  private async withUser(
    request: WithdrawalRequest,
  ): Promise<AdminWithdrawalResponse> {
    const withUser = await this.repository.findOne({
      where: { id: request.id },
      relations: { user: true, payoutBatch: true },
    });
    return toAdminWithdrawalResponse(withUser ?? request);
  }
}

// phase2-data-model.md §3.3: no withdrawal fee for now. The column is
// already in place, so charging one later needs no migration.
const WITHDRAWAL_FEE = 0;

function amountMessage(violation: 'invalid' | 'min' | 'dailyLimit'): string {
  if (violation === 'min') return t('withdrawal.belowMinimum');
  if (violation === 'dailyLimit') return t('withdrawal.dailyLimitReached');
  return t('withdrawal.amountInvalid');
}

// Every payout write takes the row's lock first, so the admin's call and
// the reconcile pass can never decide the same request at once.
async function lockRequest(
  manager: EntityManager,
  id: number,
): Promise<WithdrawalRequest> {
  const locked = await manager
    .createQueryBuilder(WithdrawalRequest, 'request')
    .setLock('pessimistic_write')
    .where('request.id = :id', { id })
    .getOne();
  if (!locked) throw new NotFoundException(t('withdrawal.notFound'));
  return locked;
}

// Who asked to be paid out, for the admins' bell.
async function ownerName(
  manager: EntityManager,
  userId: number,
): Promise<string> {
  const owner = await manager.getRepository(User).findOne({
    where: { id: userId },
    select: ['id', 'name'],
  });
  return owner?.name ?? '';
}
