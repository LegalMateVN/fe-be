import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Paginated, PageOptionsDto, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { WalletService } from '../wallet/wallet.service';
import { BankAccountService } from './bank-account.service';
import {
  CreateWithdrawalDto,
  PayWithdrawalDto,
  RejectWithdrawalDto,
  WithdrawalQueryDto,
} from './dto/withdrawal.dto';
import { WithdrawalRequest } from './entities/withdrawal-request.entity';
import { WithdrawalStatus } from './enums/withdrawal.enums';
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
  remainingDailyAllowance,
  vietnamDayRange,
  WithdrawalLimits,
} from './withdrawal.rules';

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

  // The request and its hold commit together, so a hold that doesn't fit
  // the balance leaves no request behind.
  async create(
    userId: number,
    dto: CreateWithdrawalDto,
  ): Promise<WithdrawalResponse> {
    const limits = await this.getLimits();
    const request = await this.dataSource.transaction(async (manager) => {
      const account = await this.bankAccountService.findOwnedOrThrow(
        manager,
        userId,
        dto.bankAccountId,
      );
      // The day's total only concerns this owner's own rows; the
      // balance itself is checked by the hold below, under a wallet lock.
      const requestedToday = await this.requestedToday(manager, userId);
      const violation = findWithdrawalAmountViolation(
        dto.amount,
        requestedToday,
        limits,
      );
      if (violation) throw new BadRequestException(amountMessage(violation));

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
      return saved;
    });
    this.logger.log(
      `Withdrawal ${request.id} requested: user id=${userId}, ${request.amount}`,
    );
    return toWithdrawalResponse(request);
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
      },
    );
    this.logger.log(
      `Withdrawal ${id} paid by admin id=${adminId}: ${request.amount}`,
    );
    return this.withUser(request);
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
      relations: { user: true },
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
