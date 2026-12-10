import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'crypto';
import { Paginated, PageOptionsDto, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, In, LessThan, Repository } from 'typeorm';
import { AuditLogService, SYSTEM_ACTOR } from '../audit-log/audit-log.service';
import {
  AuditAction,
  AuditTargetType,
} from '../audit-log/enums/audit-log.enums';
import { formatVnd } from '../invoice/invoice-format';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { PaymentProvider, TopupStatus } from '../topup/enums/topup.enums';
import {
  GatewayError,
  GatewayPaymentState,
} from '../topup/gateways/payment-gateway';
import { PayosGateway } from '../topup/gateways/payos.gateway';
import { PaymentNotificationRegistry } from '../topup/payment-notification.registry';
import { User } from '../user/entities/user.entity';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { Wallet } from '../wallet/entities/wallet.entity';
import {
  SystemWalletCode,
  TransactionDirection,
  WalletTransactionType,
} from '../wallet/enums/wallet.enums';
import { WalletService } from '../wallet/wallet.service';
import { ManualFundingDto, PromotionAmountDto } from './dto/promotion.dto';
import { PromotionFunding } from './entities/promotion-funding.entity';
import { VoucherCampaign } from './entities/voucher-campaign.entity';
import {
  PromotionFundingSource,
  PromotionFundingStatus,
  VoucherCampaignStatus,
} from './enums/promotion.enums';
import {
  PromotionFundingResponse,
  PromotionFundSummary,
  PromotionLedgerEntry,
  toPromotionFundingResponse,
  toPromotionLedgerEntry,
} from './promotion.mapper';
import { committedAmount, freeFundAmount } from './voucher.rules';

const MINUTE_MS = 60_000;
// Left alone this long after creation: the accountant is most likely still
// on PayOS's page.
const RECONCILE_AFTER_MS = 2 * MINUTE_MS;

// The promotion fund (accountant-voucher.md § B2): the PROMOTION system
// wallet that pays for client vouchers, and the money put into it. Only the
// accountant puts money in or takes it out; the admin only looks.
//
// Three ways in, each a PromotionFundings row:
// - PayOS: a QR code the platform's owners pay. Confirmed like a top-up —
//   the webhook only says "look at order X", the answer is always asked of
//   PayOS (on the webhook, on the result page, every 5 minutes) and the
//   fund is credited once, under a row lock.
// - By hand: a transfer already made to the company account, with its
//   bank reference.
// - From revenue: fees already earned, PLATFORM_REVENUE → PROMOTION.
// And one way back: money no campaign has been promised, to
// PLATFORM_REVENUE. Nothing ever leaves the fund for outside the system.
@Injectable()
export class PromotionFundService implements OnModuleInit {
  private readonly logger = new Logger(PromotionFundService.name);
  private isReconciling = false;

  constructor(
    @InjectRepository(PromotionFunding)
    private readonly fundings: Repository<PromotionFunding>,
    @InjectRepository(VoucherCampaign)
    private readonly campaigns: Repository<VoucherCampaign>,
    @InjectRepository(WalletTransaction)
    private readonly transactions: Repository<WalletTransaction>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly walletService: WalletService,
    private readonly notificationService: NotificationService,
    private readonly payos: PayosGateway,
    private readonly otherPayments: PaymentNotificationRegistry,
    private readonly configService: ConfigService,
    private readonly auditLog: AuditLogService,
  ) {}

  // PayOS sends the fund's webhooks to the top-ups' URL.
  onModuleInit(): void {
    this.otherPayments.register((provider, orderCode) =>
      this.handleNotification(provider, orderCode),
    );
  }

  // ── Reads ──────────────────────────────────────────────────────────────

  async getSummary(): Promise<PromotionFundSummary> {
    const [balance, active, pendingApprovalCount, moved] = await Promise.all([
      this.walletService.promotionFundBalance(),
      this.activeCampaigns(this.dataSource.manager),
      this.campaigns.countBy({
        status: VoucherCampaignStatus.PENDING_APPROVAL,
      }),
      this.movedOnFund(),
    ]);
    const committed = committedAmount(active);
    return {
      balance,
      committed,
      free: freeFundAmount(balance, active),
      totalFunded: moved.funded,
      totalSubsidized: moved.subsidized,
      activeCampaignCount: active.length,
      pendingApprovalCount,
    };
  }

  async findFundings(
    pageOptions: PageOptionsDto,
  ): Promise<Paginated<PromotionFundingResponse>> {
    const qb = this.fundings
      .createQueryBuilder('funding')
      .innerJoinAndSelect('funding.createdBy', 'createdBy')
      .orderBy('funding.createdAt', 'DESC')
      .addOrderBy('funding.id', 'DESC');
    const { items, meta } = await paginate(qb, pageOptions);
    return { items: items.map(toPromotionFundingResponse), meta };
  }

  // Every movement of the fund, newest first: money in, back to revenue,
  // voucher subsidies and their refunds.
  async findLedger(
    pageOptions: PageOptionsDto,
  ): Promise<Paginated<PromotionLedgerEntry>> {
    const qb = this.transactions
      .createQueryBuilder('transaction')
      .innerJoin('transaction.wallet', 'wallet')
      .where('wallet.code = :code', { code: SystemWalletCode.PROMOTION })
      .orderBy('transaction.createdAt', 'DESC')
      .addOrderBy('transaction.id', 'DESC');
    const { items, meta } = await paginate(qb, pageOptions);
    const ids = [
      ...new Set(
        items
          .map((item) => item.createdById)
          .filter((id): id is number => id !== null),
      ),
    ];
    const names = new Map(
      (ids.length
        ? await this.users.find({
            where: { id: In(ids) },
            select: ['id', 'name'],
            withDeleted: true,
          })
        : []
      ).map((user) => [user.id, user.name]),
    );
    return {
      items: items.map((item) =>
        toPromotionLedgerEntry(
          item,
          item.createdById ? (names.get(item.createdById) ?? null) : null,
        ),
      ),
      meta,
    };
  }

  // The result page asks this while PayOS confirms: a pending one is asked
  // of PayOS first.
  async findFunding(orderCode: number): Promise<PromotionFundingResponse> {
    const funding = await this.fundings.findOneBy({ orderCode });
    if (!funding) throw new NotFoundException(t('promotion.fundingNotFound'));
    if (funding.status === PromotionFundingStatus.PENDING) {
      await this.sync(funding);
    }
    return this.withCreator(funding.id);
  }

  // ── Money in ───────────────────────────────────────────────────────────

  // A PayOS QR code for the platform's owners to pay into the fund. The
  // fund is credited only once PayOS confirms.
  async fundThroughPayos(
    accountantId: number,
    dto: PromotionAmountDto,
  ): Promise<PromotionFundingResponse> {
    if (!this.payos.isConfigured()) {
      throw new BadRequestException(t('topup.providerUnavailable'));
    }
    const orderCode = newOrderCode();
    const funding = await this.fundings.save(
      this.fundings.create({
        source: PromotionFundingSource.PAYOS,
        amount: dto.amount,
        orderCode,
        note: dto.note ?? null,
        createdById: accountantId,
        expiresAt: new Date(
          Date.now() + this.payos.linkLifetimeMinutes * MINUTE_MS,
        ),
      }),
    );
    try {
      const payment = await this.payos.createPayment({
        orderCode,
        amount: funding.amount,
        returnUrl: this.resultUrl(orderCode),
        expiresAt: funding.expiresAt!,
      });
      funding.checkoutUrl = payment.checkoutUrl;
      funding.providerPayload = payment.payload;
    } catch (error) {
      this.logger.error(`Promotion funding ${orderCode}: ${String(error)}`);
      funding.status = PromotionFundingStatus.FAILED;
      await this.fundings.save(funding);
      throw new BadGatewayException(t('topup.gatewayError'));
    }
    await this.dataSource.transaction(async (manager) => {
      await manager.save(funding);
      await this.auditLog.record(manager, {
        actor: accountantId,
        action: AuditAction.PROMOTION_FUNDING_PAYOS_CREATED,
        targetType: AuditTargetType.PROMOTION_FUNDING,
        targetId: funding.id,
        data: { amount: funding.amount, orderCode, note: funding.note },
      });
    });
    this.logger.log(
      `Promotion funding ${orderCode} created by user id=${accountantId}: ${funding.amount} via PayOS`,
    );
    return this.withCreator(funding.id);
  }

  // The accountant gives up on a PayOS funding not paid yet. PayOS is
  // asked first: money already paid stays paid.
  async cancelPayosFunding(
    orderCode: number,
    accountantId: number,
  ): Promise<PromotionFundingResponse> {
    const funding = await this.fundings.findOneBy({ orderCode });
    if (!funding) throw new NotFoundException(t('promotion.fundingNotFound'));
    const synced = await this.sync(funding);
    if (synced.status !== PromotionFundingStatus.PENDING) {
      return this.withCreator(funding.id);
    }
    const cancelled = await this.dataSource.transaction(async (manager) => {
      const locked = await lockFunding(manager, funding.id);
      if (locked.status !== PromotionFundingStatus.PENDING) return false;
      locked.status = PromotionFundingStatus.CANCELLED;
      await manager.save(locked);
      await this.auditLog.record(manager, {
        actor: accountantId,
        action: AuditAction.PROMOTION_FUNDING_PAYOS_CANCELLED,
        targetType: AuditTargetType.PROMOTION_FUNDING,
        targetId: locked.id,
        data: { amount: locked.amount, orderCode: locked.orderCode },
      });
      return true;
    });
    if (cancelled) await this.payos.cancelPayment(toGatewayOrder(funding));
    return this.withCreator(funding.id);
  }

  // A transfer already made to the company account (§ B2, 1b): the fund is
  // credited at once and the bank reference kept as proof.
  async recordManualFunding(
    accountantId: number,
    dto: ManualFundingDto,
  ): Promise<PromotionFundingResponse> {
    const funding = await this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(
        manager.create(PromotionFunding, {
          source: PromotionFundingSource.MANUAL,
          amount: dto.amount,
          status: PromotionFundingStatus.PAID,
          bankReference: dto.bankReference,
          note: dto.note ?? null,
          createdById: accountantId,
          paidAt: new Date(),
        }),
      );
      await this.walletService.creditPromotionFunding(manager, {
        fundingId: saved.id,
        amount: saved.amount,
        note: fundingNote(saved),
        createdById: accountantId,
      });
      await this.auditLog.record(manager, {
        actor: accountantId,
        action: AuditAction.PROMOTION_FUNDING_MANUAL,
        targetType: AuditTargetType.PROMOTION_FUNDING,
        targetId: saved.id,
        data: {
          amount: saved.amount,
          bankReference: saved.bankReference,
          note: saved.note,
        },
      });
      return saved;
    });
    this.logger.log(
      `Promotion funding ${funding.id} recorded by user id=${accountantId}: ${funding.amount} (${funding.bankReference})`,
    );
    return this.withCreator(funding.id);
  }

  // Fees already earned, into the fund (§ B2, 2). Refused when
  // PLATFORM_REVENUE holds less.
  async fundFromRevenue(
    accountantId: number,
    dto: PromotionAmountDto,
  ): Promise<PromotionFundingResponse> {
    const funding = await this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(
        manager.create(PromotionFunding, {
          source: PromotionFundingSource.REVENUE,
          amount: dto.amount,
          status: PromotionFundingStatus.PAID,
          note: dto.note ?? null,
          createdById: accountantId,
          paidAt: new Date(),
        }),
      );
      await this.walletService.transferRevenueToPromotion(manager, {
        fundingId: saved.id,
        amount: saved.amount,
        note: dto.note ?? null,
        createdById: accountantId,
      });
      await this.auditLog.record(manager, {
        actor: accountantId,
        action: AuditAction.PROMOTION_FUNDING_FROM_REVENUE,
        targetType: AuditTargetType.PROMOTION_FUNDING,
        targetId: saved.id,
        data: { amount: saved.amount, note: saved.note },
      });
      return saved;
    });
    this.logger.log(
      `Promotion funding ${funding.id} from revenue by user id=${accountantId}: ${funding.amount}`,
    );
    return this.withCreator(funding.id);
  }

  // Money no campaign has been promised, back to PLATFORM_REVENUE (§ B2).
  // Decided under the fund's lock, so a campaign approved at the same
  // moment can't count on the same money.
  async returnToRevenue(
    accountantId: number,
    dto: PromotionAmountDto,
  ): Promise<PromotionFundSummary> {
    await this.dataSource.transaction(async (manager) => {
      const free = await this.lockFreeAmount(manager);
      if (dto.amount > free) {
        throw new BadRequestException(
          t('promotion.returnExceedsFree', { free: vnd(Math.max(0, free)) }),
        );
      }
      await this.walletService.transferPromotionToRevenue(manager, {
        amount: dto.amount,
        note: dto.note ?? null,
        createdById: accountantId,
      });
      await this.auditLog.record(manager, {
        actor: accountantId,
        action: AuditAction.PROMOTION_FUND_RETURNED_TO_REVENUE,
        targetType: AuditTargetType.PROMOTION_FUND,
        targetId: null,
        data: { amount: dto.amount, freeBefore: free, note: dto.note ?? null },
      });
    });
    this.logger.log(
      `Promotion fund: ${dto.amount} back to revenue by user id=${accountantId}`,
    );
    return this.getSummary();
  }

  // ── Shared with the campaigns ──────────────────────────────────────────

  // Locks the fund (WalletService.lockPromotionFund) and returns what no
  // running campaign has been promised. The caller decides in the same
  // transaction.
  async lockFreeAmount(manager: EntityManager): Promise<number> {
    const balance = await this.walletService.lockPromotionFund(manager);
    return freeFundAmount(balance, await this.activeCampaigns(manager));
  }

  // ── PayOS confirmation ─────────────────────────────────────────────────

  // A webhook for an order that isn't a top-up. True when it is one of the
  // fund's.
  private async handleNotification(
    provider: PaymentProvider,
    orderCode: number,
  ): Promise<boolean> {
    if (provider !== PaymentProvider.PAYOS) return false;
    const funding = await this.fundings.findOneBy({ orderCode });
    if (!funding) return false;
    if (funding.status === PromotionFundingStatus.PENDING) {
      await this.sync(funding);
    }
    return true;
  }

  // Safety net for a missed webhook and an abandoned QR code.
  @Cron(CronExpression.EVERY_5_MINUTES)
  async reconcilePending(): Promise<void> {
    if (this.isReconciling) return;
    this.isReconciling = true;
    try {
      const pending = await this.fundings.find({
        where: {
          status: PromotionFundingStatus.PENDING,
          createdAt: LessThan(new Date(Date.now() - RECONCILE_AFTER_MS)),
        },
        order: { createdAt: 'ASC' },
        take: 100,
      });
      for (const funding of pending) await this.sync(funding);
    } catch (error) {
      this.logger.error(`Promotion funding reconcile failed: ${String(error)}`);
    } finally {
      this.isReconciling = false;
    }
  }

  private async sync(funding: PromotionFunding): Promise<PromotionFunding> {
    let state: GatewayPaymentState | null = null;
    if (this.payos.isConfigured()) {
      try {
        state = await this.payos.queryPayment(toGatewayOrder(funding));
      } catch (error) {
        if (!(error instanceof GatewayError)) throw error;
        this.logger.warn(
          `Promotion funding ${funding.orderCode}: ${error.message}`,
        );
      }
    }
    return this.apply(funding.id, state);
  }

  // Under a row lock: the result page, the webhook and the cron may race on
  // one funding and the fund is still credited once. `paid` wins over every
  // other state, as for top-ups.
  private async apply(
    fundingId: number,
    state: GatewayPaymentState | null,
  ): Promise<PromotionFunding> {
    let expired: PromotionFunding | null = null;
    const funding = await this.dataSource.transaction(async (manager) => {
      const locked = await lockFunding(manager, fundingId);
      if (locked.status === PromotionFundingStatus.PAID) return locked;

      if (state?.status === TopupStatus.PAID) {
        locked.providerPayload = state.payload;
        if (state.paidAmount !== locked.amount) {
          this.logger.error(
            `Promotion funding ${locked.orderCode}: PayOS paid ${state.paidAmount}, funding is ${locked.amount}`,
          );
          locked.status = PromotionFundingStatus.FAILED;
          await this.auditLog.record(manager, {
            actor: SYSTEM_ACTOR,
            action: AuditAction.PROMOTION_FUNDING_AMOUNT_MISMATCH,
            targetType: AuditTargetType.PROMOTION_FUNDING,
            targetId: locked.id,
            data: {
              amount: locked.amount,
              paidAmount: state.paidAmount,
              orderCode: locked.orderCode,
            },
          });
          return manager.save(locked);
        }
        locked.status = PromotionFundingStatus.PAID;
        locked.paidAt = new Date();
        await manager.save(locked);
        await this.walletService.creditPromotionFunding(manager, {
          fundingId: locked.id,
          amount: locked.amount,
          note: fundingNote(locked),
          createdById: locked.createdById,
        });
        await this.notificationService.notifyFinanceStaff(
          NotificationType.PROMOTION_FUNDED,
          { fundingId: locked.id, amount: locked.amount },
          manager,
        );
        await this.auditLog.record(manager, {
          actor: SYSTEM_ACTOR,
          action: AuditAction.PROMOTION_FUNDING_PAID,
          targetType: AuditTargetType.PROMOTION_FUNDING,
          targetId: locked.id,
          data: { amount: locked.amount, orderCode: locked.orderCode },
        });
        this.logger.log(
          `Promotion funding ${locked.orderCode} paid: ${locked.amount}`,
        );
        return locked;
      }

      if (locked.status !== PromotionFundingStatus.PENDING) return locked;
      if (state && state.status !== TopupStatus.PENDING) {
        locked.status = toFundingStatus(state.status);
        locked.providerPayload = state.payload;
        return manager.save(locked);
      }
      if (locked.expiresAt && locked.expiresAt.getTime() < Date.now()) {
        locked.status = PromotionFundingStatus.EXPIRED;
        expired = locked;
        return manager.save(locked);
      }
      return locked;
    });
    if (expired) await this.payos.cancelPayment(toGatewayOrder(expired));
    return funding;
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  private activeCampaigns(manager: EntityManager) {
    return manager.find(VoucherCampaign, {
      where: { status: VoucherCampaignStatus.ACTIVE },
      select: ['id', 'budget', 'spentAmount'],
    });
  }

  // Money in (from outside and from revenue) and subsidies out, net of
  // what came back.
  private async movedOnFund(): Promise<{ funded: number; subsidized: number }> {
    const rows = await this.transactions
      .createQueryBuilder('transaction')
      .innerJoin(Wallet, 'wallet', 'wallet.id = transaction.walletId')
      .select('transaction.type', 'type')
      .addSelect('transaction.direction', 'direction')
      .addSelect('SUM(transaction.amount)', 'total')
      .where('wallet.code = :code', { code: SystemWalletCode.PROMOTION })
      .groupBy('transaction.type')
      .addGroupBy('transaction.direction')
      .getRawMany<{
        type: WalletTransactionType;
        direction: TransactionDirection;
        total: string;
      }>();
    const of = (type: WalletTransactionType, direction: TransactionDirection) =>
      Number(
        rows.find((row) => row.type === type && row.direction === direction)
          ?.total ?? 0,
      );
    const { CREDIT, DEBIT } = TransactionDirection;
    return {
      funded:
        of(WalletTransactionType.PROMOTION_FUNDING, CREDIT) +
        of(WalletTransactionType.PROMOTION_TRANSFER, CREDIT),
      subsidized:
        of(WalletTransactionType.VOUCHER_SUBSIDY, DEBIT) -
        of(WalletTransactionType.VOUCHER_SUBSIDY_REFUND, CREDIT),
    };
  }

  private async withCreator(id: number): Promise<PromotionFundingResponse> {
    const funding = await this.fundings.findOneOrFail({
      where: { id },
      relations: { createdBy: true },
    });
    return toPromotionFundingResponse(funding);
  }

  private resultUrl(orderCode: number): string {
    const frontend = this.configService
      .getOrThrow<string>('FRONTEND_URL')
      .replace(/\/$/, '');
    return `${frontend}/admin/finance/promotion?funding=${orderCode}`;
  }
}

async function lockFunding(
  manager: EntityManager,
  id: number,
): Promise<PromotionFunding> {
  return manager
    .createQueryBuilder(PromotionFunding, 'funding')
    .setLock('pessimistic_write')
    .where('funding.id = :id', { id })
    .getOneOrFail();
}

function toGatewayOrder(funding: PromotionFunding) {
  return { orderCode: funding.orderCode!, amount: funding.amount };
}

// What the fund's history says about money that came in.
function fundingNote(funding: PromotionFunding): string {
  const how =
    funding.source === PromotionFundingSource.PAYOS
      ? 'PayOS'
      : `Chuyển khoản ${funding.bankReference ?? ''}`.trim();
  return funding.note ? `${how} · ${funding.note}` : how;
}

function toFundingStatus(status: TopupStatus): PromotionFundingStatus {
  switch (status) {
    case TopupStatus.CANCELLED:
      return PromotionFundingStatus.CANCELLED;
    case TopupStatus.EXPIRED:
      return PromotionFundingStatus.EXPIRED;
    case TopupStatus.FAILED:
      return PromotionFundingStatus.FAILED;
    default:
      return PromotionFundingStatus.PENDING;
  }
}

function vnd(amount: number): string {
  return `${formatVnd(amount)}đ`;
}

// Like a top-up's order code (ms timestamp + 3 random digits), in PayOS's
// and JS's integer range; the column is unique, and so is PayOS's.
function newOrderCode(): number {
  return Date.now() * 1000 + randomInt(1000);
}
