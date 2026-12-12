import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Paginated, PageOptionsDto, paginate } from 'src/common/pagination';
import { isStaffRole, STAFF_ROLES } from 'src/global/globalEnum';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { AuditLogService } from '../audit-log/audit-log.service';
import {
  AuditAction,
  AuditTargetType,
} from '../audit-log/enums/audit-log.enums';
import { User } from '../user/entities/user.entity';
import { CreateWalletAdjustmentDto } from './dto/wallet.dto';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { Wallet } from './entities/wallet.entity';
import {
  BalanceBucket,
  SystemWalletCode,
  TransactionDirection,
  WalletTransactionType,
} from './enums/wallet.enums';
import {
  applyLegs,
  InsufficientBalanceError,
  isValidAmount,
  LedgerLeg,
  lockOrder,
  transferLegs,
  WalletBalances,
} from './wallet-ledger';
import {
  splitVoucherDisputeRefund,
  VoucherDisputeRefundSplit,
} from './wallet-dispute';
import {
  toWalletSummary,
  toWalletTransactionResponse,
  WalletOwnerResponse,
  WalletSummary,
  WalletTransactionResponse,
} from './wallet.mapper';

const { AVAILABLE, PENDING } = BalanceBucket;

// Enough to pick one account by a few letters of its name or email.
const OWNER_SEARCH_LIMIT = 10;

// One idempotent part of an operation: a transfer (two legs) or a movement
// with an outside party (one leg).
interface Movement {
  idempotencyKey: string;
  type: WalletTransactionType;
  legs: LedgerLeg[];
}

interface MovementContext {
  refType?: string;
  refId?: number;
  note?: string;
  // null when nobody in particular did it (a cron, a gateway answering
  // later); the column is nullable for the same reason.
  createdById?: number | null;
}

// Consultation money flow (phase2-data-model.md §6). Every method takes the
// caller's EntityManager so the status change and the money move commit
// together, and is idempotent: calling it again for the same consultation is
// a no-op that returns false. Amounts are VND, taken from the consultation
// (price, lawyerEarning, platformFee); a 0 amount moves nothing.
export interface ConsultationPayment {
  consultationId: number;
  userId: number;
  amount: number;
  // refundConsultation only: the voucher discount the PROMOTION fund paid
  // in at hire time (holdVoucherSubsidy), given back to the fund. 0 or left
  // out for a consultation hired without a voucher.
  subsidy?: number;
}

// The part of a price the PROMOTION fund pays for a client's voucher
// (accountant-voucher.md § B2), held in ESCROW next to what the client paid.
export interface VoucherSubsidy {
  consultationId: number;
  amount: number;
}

export interface ConsultationRelease {
  consultationId: number;
  lawyerUserId: number;
  lawyerEarning: number;
  platformFee: number;
}

// A dispute's refund (refundDisputedConsultation); lawyerEarning and
// platformFee are the consultation's, copied at hire time.
export interface DisputeRefund {
  consultationId: number;
  userId: number;
  lawyerUserId: number;
  amount: number;
  lawyerEarning: number;
  platformFee: number;
  // With a voucher (accountant-voucher.md § B5): what the client actually
  // paid and the discount the fund paid. The client gets back at most
  // paidAmount; the fund gets back its share. Left out: no voucher, and
  // paidAmount is the whole price.
  paidAmount?: number;
  discountAmount?: number;
}

// Money put into the PROMOTION fund (PromotionFundings): from outside the
// system (PayOS, a bank transfer) or from PLATFORM_REVENUE.
export interface PromotionFundingMove {
  fundingId: number;
  amount: number;
  note: string | null;
  // Null when PayOS confirmed it later and nobody was in the request.
  createdById: number | null;
}

export interface EarningSettlement {
  consultationId: number;
  lawyerUserId: number;
  amount: number;
}

// A withdrawal request. amount is what the owner receives, feeAmount what
// the platform keeps on top of it (0 today, see §3.3).
export interface WithdrawalPayment {
  withdrawalId: number;
  userId: number;
  amount: number;
  feeAmount: number;
}

// A paid gateway order (TopupOrders). note names the gateway for the
// owner's history, e.g. "PayOS".
export interface TopupCredit {
  topupOrderId: number;
  userId: number;
  amount: number;
  note: string;
}

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    @InjectRepository(Wallet)
    private readonly walletRepository: Repository<Wallet>,
    @InjectRepository(WalletTransaction)
    private readonly transactionRepository: Repository<WalletTransaction>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly auditLog: AuditLogService,
  ) {}

  // ── Reads ──────────────────────────────────────────────────────────────

  // A user without a wallet yet simply has nothing in it.
  async getSummary(userId: number): Promise<WalletSummary> {
    const wallet = await this.walletRepository.findOneBy({ userId });
    return toWalletSummary(wallet);
  }

  async getTransactions(
    userId: number,
    pageOptions: PageOptionsDto,
  ): Promise<Paginated<WalletTransactionResponse>> {
    const qb = this.transactionRepository
      .createQueryBuilder('transaction')
      .innerJoin('transaction.wallet', 'wallet')
      .where('wallet.userId = :userId', { userId })
      .orderBy('transaction.createdAt', 'DESC')
      .addOrderBy('transaction.id', 'DESC');
    const { items, meta } = await paginate(qb, pageOptions);
    return { items: items.map(toWalletTransactionResponse), meta };
  }

  // ── Admin ──────────────────────────────────────────────────────────────

  async getSummaryForAdmin(userId: number): Promise<WalletSummary> {
    await this.findWalletOwnerOrThrow(userId);
    return this.getSummary(userId);
  }

  // The accountant adjusts wallets from the finance page, which has no user
  // list: the few accounts that can hold a wallet (not staff) whose name or
  // email matches, newest first.
  async searchOwners(search?: string): Promise<WalletOwnerResponse[]> {
    const qb = this.userRepository
      .createQueryBuilder('user')
      .select(['user.id', 'user.name', 'user.email', 'user.role'])
      .where('user.role NOT IN (:...staffRoles)', { staffRoles: STAFF_ROLES })
      .orderBy('user.created_At', 'DESC')
      .addOrderBy('user.id', 'DESC')
      .take(OWNER_SEARCH_LIMIT);
    if (search) {
      qb.andWhere(
        '(unaccent(LOWER(user.name)) LIKE unaccent(LOWER(:search)) OR LOWER(user.email) LIKE LOWER(:search))',
        { search: `%${search}%` },
      );
    }
    const users = await qb.getMany();
    return users.map(({ id, name, email, role }) => ({
      id,
      name,
      email,
      role,
    }));
  }

  // Manual credit (amount > 0) or debit (amount < 0) of a user's available
  // balance, e.g. for demos before top-ups exist or to fix a mistake. The
  // note is shown to the user in their history.
  async adjust(
    userId: number,
    adminId: number,
    dto: CreateWalletAdjustmentDto,
  ): Promise<WalletSummary> {
    await this.findWalletOwnerOrThrow(userId);
    await this.dataSource.transaction(async (manager) => {
      const walletId = await this.userWalletId(manager, userId);
      await this.post(
        manager,
        [
          {
            idempotencyKey: `adjustment:${randomUUID()}`,
            type: WalletTransactionType.ADJUSTMENT,
            legs: [
              {
                walletId,
                bucket: AVAILABLE,
                direction:
                  dto.amount > 0
                    ? TransactionDirection.CREDIT
                    : TransactionDirection.DEBIT,
                amount: Math.abs(dto.amount),
              },
            ],
          },
        ],
        { note: dto.note, createdById: adminId },
      );
      await this.auditLog.record(manager, {
        actor: adminId,
        action: AuditAction.WALLET_ADJUSTED,
        targetType: AuditTargetType.WALLET,
        targetId: userId,
        data: { walletId, amount: dto.amount, note: dto.note },
      });
    });
    this.logger.log(
      `Admin id=${adminId} adjusted wallet of user id=${userId} by ${dto.amount}`,
    );
    return this.getSummary(userId);
  }

  // ── Consultation money flow ────────────────────────────────────────────
  //
  // Each step moves exactly what an earlier step put in, checked against the
  // ledger after the wallets are locked: ESCROW pools every consultation's
  // money, so a refund or release that doesn't match its hold would quietly
  // spend another consultation's money. A mismatch throws
  // LedgerMismatchError — a bug in the caller, never a user error.

  // Hire: the price leaves the user's balance into ESCROW. Throws
  // BadRequestException (wallet.insufficientBalance) when it doesn't fit.
  async holdForConsultation(
    manager: EntityManager,
    payment: ConsultationPayment,
  ): Promise<boolean> {
    const userWalletId = await this.userWalletId(manager, payment.userId);
    const escrowId = await this.systemWalletId(
      manager,
      SystemWalletCode.ESCROW,
    );
    return this.post(
      manager,
      [
        {
          idempotencyKey: consultationKey(payment.consultationId, 'hold'),
          type: WalletTransactionType.CONSULTATION_HOLD,
          legs: transferLegs(
            { walletId: userWalletId, bucket: AVAILABLE },
            { walletId: escrowId, bucket: AVAILABLE },
            payment.amount,
          ),
        },
      ],
      consultationRef(payment.consultationId),
    );
  }

  // Hire with a voucher (accountant-voucher.md § B2, B4): the PROMOTION
  // fund pays the discount into ESCROW, so ESCROW still holds the full
  // price and release, settle and the lawyer's earning don't change. Called
  // in the same transaction as holdForConsultation(paidAmount) and
  // VoucherCampaignService.consumeBudget, which already capped the discount
  // at what the campaign may spend.
  async holdVoucherSubsidy(
    manager: EntityManager,
    subsidy: VoucherSubsidy,
  ): Promise<boolean> {
    const promotionId = await this.systemWalletId(
      manager,
      SystemWalletCode.PROMOTION,
    );
    const escrowId = await this.systemWalletId(
      manager,
      SystemWalletCode.ESCROW,
    );
    try {
      return await this.post(
        manager,
        [
          {
            idempotencyKey: consultationKey(subsidy.consultationId, 'subsidy'),
            type: WalletTransactionType.VOUCHER_SUBSIDY,
            legs: transferLegs(
              { walletId: promotionId, bucket: AVAILABLE },
              { walletId: escrowId, bucket: AVAILABLE },
              subsidy.amount,
            ),
          },
        ],
        consultationRef(subsidy.consultationId),
      );
    } catch (error) {
      // Campaigns are only approved against money the fund holds, so this
      // means the fund was emptied some other way: the voucher can't be
      // used, but nothing is wrong with the client's request.
      if (error instanceof InsufficientBalanceError) {
        throw new BadRequestException(t('voucher.fundExhausted'));
      }
      throw error;
    }
  }

  // Rejected / expired / cancelled / lawyer no-show: ESCROW pays the user
  // back in full, and a voucher's subsidy goes back to the PROMOTION fund.
  // Only for a held consultation that wasn't released.
  async refundConsultation(
    manager: EntityManager,
    payment: ConsultationPayment,
  ): Promise<boolean> {
    const { consultationId, amount } = payment;
    const subsidy = payment.subsidy ?? 0;
    const userWalletId = await this.userWalletId(manager, payment.userId);
    const escrowId = await this.systemWalletId(
      manager,
      SystemWalletCode.ESCROW,
    );
    const promotionId = await this.systemWalletId(
      manager,
      SystemWalletCode.PROMOTION,
    );
    return this.post(
      manager,
      [
        {
          idempotencyKey: consultationKey(consultationId, 'refund'),
          type: WalletTransactionType.CONSULTATION_REFUND,
          legs: transferLegs(
            { walletId: escrowId, bucket: AVAILABLE },
            { walletId: userWalletId, bucket: AVAILABLE },
            amount,
          ),
        },
        {
          idempotencyKey: consultationKey(consultationId, 'subsidy_refund'),
          type: WalletTransactionType.VOUCHER_SUBSIDY_REFUND,
          legs: transferLegs(
            { walletId: escrowId, bucket: AVAILABLE },
            { walletId: promotionId, bucket: AVAILABLE },
            subsidy,
          ),
        },
      ],
      consultationRef(consultationId),
      async (locked) => {
        await this.expectMoved(locked, consultationId, 'hold', amount);
        // Also when there is no voucher (0): a subsidy held but not given
        // back would stay in ESCROW for good.
        await this.expectMoved(locked, consultationId, 'subsidy', subsidy);
        await this.expectNotMoved(locked, consultationId, ['release', 'fee']);
      },
    );
  }

  // Completed: the lawyer's earning goes to their pendingBalance (held for
  // the dispute window), the fee to PLATFORM_REVENUE. Together they must be
  // exactly what was held, and the consultation must not have been refunded.
  async releaseConsultation(
    manager: EntityManager,
    release: ConsultationRelease,
  ): Promise<boolean> {
    const { consultationId, lawyerEarning, platformFee } = release;
    const lawyerWalletId = await this.userWalletId(
      manager,
      release.lawyerUserId,
    );
    const escrowId = await this.systemWalletId(
      manager,
      SystemWalletCode.ESCROW,
    );
    const revenueId = await this.systemWalletId(
      manager,
      SystemWalletCode.PLATFORM_REVENUE,
    );
    return this.post(
      manager,
      [
        {
          idempotencyKey: consultationKey(consultationId, 'release'),
          type: WalletTransactionType.CONSULTATION_RELEASE,
          legs: transferLegs(
            { walletId: escrowId, bucket: AVAILABLE },
            { walletId: lawyerWalletId, bucket: PENDING },
            lawyerEarning,
          ),
        },
        {
          idempotencyKey: consultationKey(consultationId, 'fee'),
          type: WalletTransactionType.PLATFORM_FEE,
          legs: transferLegs(
            { walletId: escrowId, bucket: AVAILABLE },
            { walletId: revenueId, bucket: AVAILABLE },
            platformFee,
          ),
        },
      ],
      consultationRef(consultationId),
      async (locked) => {
        // What ESCROW holds for it: the client's part plus, with a voucher,
        // the fund's part (holdVoucherSubsidy).
        const held =
          (await this.movedAmount(locked, consultationId, 'hold')) +
          (await this.movedAmount(locked, consultationId, 'subsidy'));
        if (held !== lawyerEarning + platformFee) {
          throw new LedgerMismatchError(
            `Consultation ${consultationId}: expected ${lawyerEarning + platformFee} held, the ledger has ${held}`,
          );
        }
        await this.expectNotMoved(locked, consultationId, [
          'refund',
          'subsidy_refund',
        ]);
      },
    );
  }

  // The dispute window passed: the released earning becomes withdrawable.
  async settleEarning(
    manager: EntityManager,
    settlement: EarningSettlement,
  ): Promise<boolean> {
    const { consultationId, amount } = settlement;
    const lawyerWalletId = await this.userWalletId(
      manager,
      settlement.lawyerUserId,
    );
    return this.post(
      manager,
      [
        {
          idempotencyKey: consultationKey(consultationId, 'settle'),
          type: WalletTransactionType.EARNING_SETTLE,
          legs: transferLegs(
            { walletId: lawyerWalletId, bucket: PENDING },
            { walletId: lawyerWalletId, bucket: AVAILABLE },
            amount,
          ),
        },
      ],
      consultationRef(consultationId),
      (locked) => this.expectMoved(locked, consultationId, 'release', amount),
    );
  }

  // A dispute decided for the client (phase2-data-model.md §6, step 7b):
  // `amount` (up to what the client paid) goes back to the client from
  // where the release put it — the lawyer's pending earning and
  // PLATFORM_REVENUE, in the hire-time proportion (splitDisputeRefund) — and
  // what the lawyer keeps is settled at once, the dispute being over.
  //
  // With a voucher (paidAmount / discountAmount, accountant-voucher.md
  // § B5) the client gets back at most what they paid, and the PROMOTION
  // fund gets back its subsidy in the same proportion
  // (splitVoucherDisputeRefund); without one this is exactly the old split.
  //
  // Only for a released consultation that wasn't settled or refunded yet;
  // the caller checks the consultation's status, the ledger check below
  // catches the rest.
  async refundDisputedConsultation(
    manager: EntityManager,
    refund: DisputeRefund,
  ): Promise<VoucherDisputeRefundSplit> {
    const { consultationId, amount, lawyerEarning, platformFee } = refund;
    const discountAmount = refund.discountAmount ?? 0;
    const paidAmount =
      refund.paidAmount ?? lawyerEarning + platformFee - discountAmount;
    if (
      !isValidAmount(amount) ||
      amount > paidAmount ||
      paidAmount + discountAmount !== lawyerEarning + platformFee
    ) {
      throw new BadRequestException(t('wallet.invalidAmount'));
    }
    const split = splitVoucherDisputeRefund(
      amount,
      paidAmount,
      discountAmount,
      lawyerEarning,
      platformFee,
    );
    const userWalletId = await this.userWalletId(manager, refund.userId);
    const lawyerWalletId = await this.userWalletId(
      manager,
      refund.lawyerUserId,
    );
    const revenueId = await this.systemWalletId(
      manager,
      SystemWalletCode.PLATFORM_REVENUE,
    );
    const promotionId = await this.systemWalletId(
      manager,
      SystemWalletCode.PROMOTION,
    );
    await this.post(
      manager,
      [
        {
          idempotencyKey: consultationKey(consultationId, 'dispute_lawyer'),
          type: WalletTransactionType.CONSULTATION_REFUND,
          legs: transferLegs(
            { walletId: lawyerWalletId, bucket: PENDING },
            { walletId: userWalletId, bucket: AVAILABLE },
            split.clientFromLawyer,
          ),
        },
        {
          idempotencyKey: consultationKey(consultationId, 'dispute_platform'),
          type: WalletTransactionType.CONSULTATION_REFUND,
          legs: transferLegs(
            { walletId: revenueId, bucket: AVAILABLE },
            { walletId: userWalletId, bucket: AVAILABLE },
            split.clientFromPlatform,
          ),
        },
        {
          idempotencyKey: consultationKey(
            consultationId,
            'dispute_subsidy_lawyer',
          ),
          type: WalletTransactionType.VOUCHER_SUBSIDY_REFUND,
          legs: transferLegs(
            { walletId: lawyerWalletId, bucket: PENDING },
            { walletId: promotionId, bucket: AVAILABLE },
            split.promotionFromLawyer,
          ),
        },
        {
          idempotencyKey: consultationKey(
            consultationId,
            'dispute_subsidy_platform',
          ),
          type: WalletTransactionType.VOUCHER_SUBSIDY_REFUND,
          legs: transferLegs(
            { walletId: revenueId, bucket: AVAILABLE },
            { walletId: promotionId, bucket: AVAILABLE },
            split.promotionFromPlatform,
          ),
        },
        {
          idempotencyKey: consultationKey(consultationId, 'settle'),
          type: WalletTransactionType.EARNING_SETTLE,
          legs: transferLegs(
            { walletId: lawyerWalletId, bucket: PENDING },
            { walletId: lawyerWalletId, bucket: AVAILABLE },
            split.settled,
          ),
        },
      ],
      consultationRef(consultationId),
      async (locked) => {
        await this.expectMoved(
          locked,
          consultationId,
          'release',
          lawyerEarning,
        );
        await this.expectMoved(locked, consultationId, 'fee', platformFee);
        await this.expectMoved(
          locked,
          consultationId,
          'subsidy',
          discountAmount,
        );
        await this.expectNotMoved(locked, consultationId, [
          'settle',
          'dispute_lawyer',
          'dispute_platform',
          'dispute_subsidy_lawyer',
          'dispute_subsidy_platform',
        ]);
      },
    );
    return split;
  }

  // ── Top-ups ────────────────────────────────────────────────────────────

  // Money that arrived through a payment gateway: a single credit to the
  // user's available balance (the paying side is outside the system).
  // Idempotent per order, like the consultation steps.
  async creditTopup(
    manager: EntityManager,
    topup: TopupCredit,
  ): Promise<boolean> {
    const walletId = await this.userWalletId(manager, topup.userId);
    return this.post(
      manager,
      [
        {
          idempotencyKey: `topup:${topup.topupOrderId}`,
          type: WalletTransactionType.TOPUP,
          legs: [
            {
              walletId,
              bucket: AVAILABLE,
              direction: TransactionDirection.CREDIT,
              amount: topup.amount,
            },
          ],
        },
      ],
      { refType: 'topup_order', refId: topup.topupOrderId, note: topup.note },
    );
  }

  // ── Withdrawals ────────────────────────────────────────────────────────
  //
  // Like the consultation flow: the money waits in ESCROW while an admin
  // looks at the request, so it can be neither spent nor withdrawn twice.
  // The bank transfer itself happens outside the system — a payout only
  // records that it did.

  // The request is made: amount + fee leave the owner's balance for ESCROW.
  // Throws BadRequestException (wallet.insufficientBalance) when short.
  async holdForWithdrawal(
    manager: EntityManager,
    payment: WithdrawalPayment,
  ): Promise<boolean> {
    const userWalletId = await this.userWalletId(manager, payment.userId);
    const escrowId = await this.systemWalletId(
      manager,
      SystemWalletCode.ESCROW,
    );
    return this.post(
      manager,
      [
        {
          idempotencyKey: withdrawalKey(payment.withdrawalId, 'hold'),
          type: WalletTransactionType.WITHDRAWAL_HOLD,
          legs: transferLegs(
            { walletId: userWalletId, bucket: AVAILABLE },
            { walletId: escrowId, bucket: AVAILABLE },
            payment.amount + payment.feeAmount,
          ),
        },
      ],
      withdrawalRef(payment.withdrawalId),
    );
  }

  // Rejected by an admin or cancelled by the owner: ESCROW gives all of it
  // back. Only for a held request that wasn't paid out.
  async refundWithdrawal(
    manager: EntityManager,
    payment: WithdrawalPayment,
  ): Promise<boolean> {
    const { withdrawalId, amount, feeAmount } = payment;
    const userWalletId = await this.userWalletId(manager, payment.userId);
    const escrowId = await this.systemWalletId(
      manager,
      SystemWalletCode.ESCROW,
    );
    return this.post(
      manager,
      [
        {
          idempotencyKey: withdrawalKey(withdrawalId, 'refund'),
          type: WalletTransactionType.WITHDRAWAL_REFUND,
          legs: transferLegs(
            { walletId: escrowId, bucket: AVAILABLE },
            { walletId: userWalletId, bucket: AVAILABLE },
            amount + feeAmount,
          ),
        },
      ],
      withdrawalRef(withdrawalId),
      async (locked) => {
        await this.expectWithdrawalMoved(
          locked,
          withdrawalId,
          'hold',
          amount + feeAmount,
        );
        await this.expectWithdrawalNotMoved(locked, withdrawalId, [
          'payout',
          'fee',
        ]);
      },
    );
  }

  // Paid: the admin transferred the money at the bank, so it leaves ESCROW
  // for good (one row, the receiving side is outside the system). Any fee
  // stays with the platform instead of leaving.
  // `adminId` is whoever released it; null when PayOS paid it out during
  // the reconcile pass and no admin was in the request (§3.3, "Chi hộ tự
  // động"). The ledger column is nullable for exactly that reason.
  async payoutWithdrawal(
    manager: EntityManager,
    payment: WithdrawalPayment,
    adminId: number | null,
  ): Promise<boolean> {
    const { withdrawalId, amount, feeAmount } = payment;
    const escrowId = await this.systemWalletId(
      manager,
      SystemWalletCode.ESCROW,
    );
    const revenueId = await this.systemWalletId(
      manager,
      SystemWalletCode.PLATFORM_REVENUE,
    );
    return this.post(
      manager,
      [
        {
          idempotencyKey: withdrawalKey(withdrawalId, 'payout'),
          type: WalletTransactionType.WITHDRAWAL_PAYOUT,
          legs: [
            {
              walletId: escrowId,
              bucket: AVAILABLE,
              direction: TransactionDirection.DEBIT,
              amount,
            },
          ],
        },
        {
          idempotencyKey: withdrawalKey(withdrawalId, 'fee'),
          type: WalletTransactionType.PLATFORM_FEE,
          legs: transferLegs(
            { walletId: escrowId, bucket: AVAILABLE },
            { walletId: revenueId, bucket: AVAILABLE },
            feeAmount,
          ),
        },
      ],
      { ...withdrawalRef(withdrawalId), createdById: adminId },
      async (locked) => {
        await this.expectWithdrawalMoved(
          locked,
          withdrawalId,
          'hold',
          amount + feeAmount,
        );
        await this.expectWithdrawalNotMoved(locked, withdrawalId, ['refund']);
      },
    );
  }

  // ── Promotion fund (accountant-voucher.md § B2) ────────────────────────

  // Locks PLATFORM_REVENUE and the PROMOTION fund (ascending id, like every
  // movement) and returns the fund's balance, for a caller that decides on
  // it before anything else may touch the fund: approving a campaign
  // against the money not yet promised, moving money back to revenue. Two
  // such decisions can then never both count on the same money.
  async lockPromotionFund(manager: EntityManager): Promise<number> {
    const wallets = await manager
      .createQueryBuilder(Wallet, 'wallet')
      .setLock('pessimistic_write')
      .where('wallet.code IN (:...codes)', {
        codes: [SystemWalletCode.PLATFORM_REVENUE, SystemWalletCode.PROMOTION],
      })
      .orderBy('wallet.id', 'ASC')
      .getMany();
    const fund = wallets.find(
      (wallet) => wallet.code === SystemWalletCode.PROMOTION,
    );
    if (!fund) throw new Error('The PROMOTION wallet is missing');
    return fund.balance;
  }

  async promotionFundBalance(): Promise<number> {
    const fund = await this.walletRepository.findOneByOrFail({
      code: SystemWalletCode.PROMOTION,
    });
    return fund.balance;
  }

  // Money the platform's owners put into the fund from outside the system
  // (PayOS, or a transfer recorded by the accountant): one credit, like a
  // top-up. Idempotent per funding.
  async creditPromotionFunding(
    manager: EntityManager,
    funding: PromotionFundingMove,
  ): Promise<boolean> {
    const promotionId = await this.systemWalletId(
      manager,
      SystemWalletCode.PROMOTION,
    );
    return this.post(
      manager,
      [
        {
          idempotencyKey: `promotion_funding:${funding.fundingId}`,
          type: WalletTransactionType.PROMOTION_FUNDING,
          legs: [
            {
              walletId: promotionId,
              bucket: AVAILABLE,
              direction: TransactionDirection.CREDIT,
              amount: funding.amount,
            },
          ],
        },
      ],
      promotionRef(funding),
    );
  }

  // Fees already earned, moved into the fund. Refused when
  // PLATFORM_REVENUE doesn't hold that much.
  async transferRevenueToPromotion(
    manager: EntityManager,
    funding: PromotionFundingMove,
  ): Promise<boolean> {
    const revenueId = await this.systemWalletId(
      manager,
      SystemWalletCode.PLATFORM_REVENUE,
    );
    const promotionId = await this.systemWalletId(
      manager,
      SystemWalletCode.PROMOTION,
    );
    return this.post(
      manager,
      [
        {
          idempotencyKey: `promotion_funding:${funding.fundingId}`,
          type: WalletTransactionType.PROMOTION_TRANSFER,
          legs: transferLegs(
            { walletId: revenueId, bucket: AVAILABLE },
            { walletId: promotionId, bucket: AVAILABLE },
            funding.amount,
          ),
        },
      ],
      promotionRef(funding),
      async (locked) => {
        const revenue = await locked.findOneByOrFail(Wallet, {
          id: revenueId,
        });
        if (revenue.balance < funding.amount) {
          throw new BadRequestException(t('promotion.revenueTooLow'));
        }
      },
    );
  }

  // Money in the fund that no campaign has been promised, back to
  // PLATFORM_REVENUE. The caller checks "not promised" under
  // lockPromotionFund in the same transaction.
  async transferPromotionToRevenue(
    manager: EntityManager,
    move: { amount: number; note: string | null; createdById: number },
  ): Promise<boolean> {
    const revenueId = await this.systemWalletId(
      manager,
      SystemWalletCode.PLATFORM_REVENUE,
    );
    const promotionId = await this.systemWalletId(
      manager,
      SystemWalletCode.PROMOTION,
    );
    return this.post(
      manager,
      [
        {
          idempotencyKey: `promotion_return:${randomUUID()}`,
          type: WalletTransactionType.PROMOTION_TRANSFER,
          legs: transferLegs(
            { walletId: promotionId, bucket: AVAILABLE },
            { walletId: revenueId, bucket: AVAILABLE },
            move.amount,
          ),
        },
      ],
      {
        refType: 'promotion_return',
        note: move.note ?? undefined,
        createdById: move.createdById,
      },
    );
  }

  // ── Forced account deletion ────────────────────────────────────────────

  // An admin deletes an account that still holds money (§7): whatever is
  // left is written out of the wallet and transferred by hand, like a
  // withdrawal payout. Both buckets are emptied, each as its own movement —
  // a single movement can't hold two debits, since the ledger's unique key
  // is (idempotencyKey, direction). Returns what was written out.
  async refundOnAccountDeletion(
    manager: EntityManager,
    userId: number,
    adminId: number,
    note: string,
  ): Promise<number> {
    const walletId = await this.userWalletId(manager, userId);
    const wallet = await manager.findOneByOrFail(Wallet, { id: walletId });
    const buckets: [BalanceBucket, number][] = [
      [AVAILABLE, wallet.balance],
      [PENDING, wallet.pendingBalance],
    ];
    await this.post(
      manager,
      buckets.map(([bucket, amount]) => ({
        idempotencyKey: `account_deletion:${userId}:${bucket}`,
        type: WalletTransactionType.ACCOUNT_DELETION_REFUND,
        legs: [
          {
            walletId,
            bucket,
            direction: TransactionDirection.DEBIT,
            amount,
          },
        ],
      })),
      {
        refType: 'account_deletion',
        refId: userId,
        note,
        createdById: adminId,
      },
    );
    return wallet.balance + wallet.pendingBalance;
  }

  // ── Core ───────────────────────────────────────────────────────────────

  // The only place balances change. Locks every wallet involved (ascending
  // id, see lockOrder), then checks idempotency and the precondition — after
  // the lock, so concurrent calls on the same wallets see each other's
  // result — applies the legs and writes the wallets and ledger rows.
  // Movements of 0 are left out (ledger amounts are always positive).
  // Returns false when no money moved: already applied, or nothing to move.
  private async post(
    manager: EntityManager,
    movements: Movement[],
    context: MovementContext,
    precondition?: (locked: EntityManager) => Promise<void>,
  ): Promise<boolean> {
    const toApply = movements.filter((movement) =>
      movement.legs.some((leg) => leg.amount !== 0),
    );
    if (toApply.length === 0) return false;
    const legs = toApply.flatMap((movement) => movement.legs);
    if (!legs.every((leg) => isValidAmount(leg.amount))) {
      throw new BadRequestException(t('wallet.invalidAmount'));
    }

    const wallets = await manager
      .createQueryBuilder(Wallet, 'wallet')
      .setLock('pessimistic_write')
      .where('wallet.id IN (:...ids)', {
        ids: lockOrder(legs.map((leg) => leg.walletId)),
      })
      .orderBy('wallet.id', 'ASC')
      .getMany();

    const alreadyApplied = await manager.exists(WalletTransaction, {
      where: {
        idempotencyKey: In(toApply.map((movement) => movement.idempotencyKey)),
      },
    });
    if (alreadyApplied) return false;
    await precondition?.(manager);

    const balances = new Map<number, WalletBalances>(
      wallets.map((wallet) => [
        wallet.id,
        { balance: wallet.balance, pendingBalance: wallet.pendingBalance },
      ]),
    );
    const groupId = randomUUID();
    const rows: Partial<WalletTransaction>[] = [];
    try {
      for (const movement of toApply) {
        for (const posted of applyLegs(balances, movement.legs)) {
          rows.push({
            ...posted,
            groupId,
            type: movement.type,
            idempotencyKey: movement.idempotencyKey,
            refType: context.refType ?? null,
            refId: context.refId ?? null,
            note: context.note ?? null,
            createdById: context.createdById ?? null,
          });
        }
      }
    } catch (error) {
      // A user's wallet short of money is the user's problem; a system
      // wallet going negative means the ledger is wrong — let it surface.
      if (
        error instanceof InsufficientBalanceError &&
        wallets.find((wallet) => wallet.id === error.walletId)?.userId
      ) {
        throw new BadRequestException(t('wallet.insufficientBalance'));
      }
      throw error;
    }

    for (const [walletId, balance] of balances) {
      await manager.update(Wallet, walletId, balance);
    }
    await manager.insert(WalletTransaction, rows);
    return true;
  }

  // What a consultation step moved (its credit leg), or 0 if it never ran
  // — a 0 step writes no rows either.
  private async movedAmount(
    manager: EntityManager,
    consultationId: number,
    step: ConsultationStep,
  ): Promise<number> {
    const row = await manager.findOneBy(WalletTransaction, {
      idempotencyKey: consultationKey(consultationId, step),
      direction: TransactionDirection.CREDIT,
    });
    return row?.amount ?? 0;
  }

  private async expectMoved(
    manager: EntityManager,
    consultationId: number,
    step: ConsultationStep,
    amount: number,
  ): Promise<void> {
    const moved = await this.movedAmount(manager, consultationId, step);
    if (moved !== amount) {
      throw new LedgerMismatchError(
        `Consultation ${consultationId}: expected ${step} of ${amount}, the ledger has ${moved}`,
      );
    }
  }

  private async expectNotMoved(
    manager: EntityManager,
    consultationId: number,
    steps: ConsultationStep[],
  ): Promise<void> {
    for (const step of steps) {
      if ((await this.movedAmount(manager, consultationId, step)) > 0) {
        throw new LedgerMismatchError(
          `Consultation ${consultationId}: already has a ${step}`,
        );
      }
    }
  }

  // What a withdrawal step moved. A payout has no credit leg (the money
  // left the system), so its debit row is the one to look at.
  private async withdrawalMovedAmount(
    manager: EntityManager,
    withdrawalId: number,
    step: WithdrawalStep,
  ): Promise<number> {
    const row = await manager.findOneBy(WalletTransaction, {
      idempotencyKey: withdrawalKey(withdrawalId, step),
      direction:
        step === 'payout'
          ? TransactionDirection.DEBIT
          : TransactionDirection.CREDIT,
    });
    return row?.amount ?? 0;
  }

  private async expectWithdrawalMoved(
    manager: EntityManager,
    withdrawalId: number,
    step: WithdrawalStep,
    amount: number,
  ): Promise<void> {
    const moved = await this.withdrawalMovedAmount(manager, withdrawalId, step);
    if (moved !== amount) {
      throw new LedgerMismatchError(
        `Withdrawal ${withdrawalId}: expected ${step} of ${amount}, the ledger has ${moved}`,
      );
    }
  }

  private async expectWithdrawalNotMoved(
    manager: EntityManager,
    withdrawalId: number,
    steps: WithdrawalStep[],
  ): Promise<void> {
    for (const step of steps) {
      if ((await this.withdrawalMovedAmount(manager, withdrawalId, step)) > 0) {
        throw new LedgerMismatchError(
          `Withdrawal ${withdrawalId}: already has a ${step}`,
        );
      }
    }
  }

  // Created on the first money movement; ON CONFLICT makes a concurrent
  // first movement safe.
  private async userWalletId(
    manager: EntityManager,
    userId: number,
  ): Promise<number> {
    await manager
      .createQueryBuilder()
      .insert()
      .into(Wallet)
      .values({ userId })
      .orIgnore()
      .execute();
    const wallet = await manager.findOneByOrFail(Wallet, { userId });
    return wallet.id;
  }

  private async systemWalletId(
    manager: EntityManager,
    code: SystemWalletCode,
  ): Promise<number> {
    const wallet = await manager.findOneByOrFail(Wallet, { code });
    return wallet.id;
  }

  // Staff (admin, accountant) hold no wallet; a deleted account is skipped
  // by findOneBy.
  private async findWalletOwnerOrThrow(userId: number): Promise<User> {
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user || isStaffRole(user.role)) {
      throw new NotFoundException(t('wallet.ownerNotFound'));
    }
    return user;
  }
}

type ConsultationStep =
  | 'hold'
  | 'refund'
  | 'release'
  | 'fee'
  | 'settle'
  | 'dispute_lawyer'
  | 'dispute_platform'
  // A voucher's part (accountant-voucher.md § B2, B5).
  | 'subsidy'
  | 'subsidy_refund'
  | 'dispute_subsidy_lawyer'
  | 'dispute_subsidy_platform';

// The caller asked for a move that doesn't match what the ledger holds for
// the consultation (see the consultation money flow above).
export class LedgerMismatchError extends Error {}

function consultationKey(
  consultationId: number,
  step: ConsultationStep,
): string {
  return `consultation:${consultationId}:${step}`;
}

function consultationRef(consultationId: number): MovementContext {
  return { refType: 'consultation', refId: consultationId };
}

type WithdrawalStep = 'hold' | 'refund' | 'payout' | 'fee';

function withdrawalKey(withdrawalId: number, step: WithdrawalStep): string {
  return `withdrawal:${withdrawalId}:${step}`;
}

function withdrawalRef(withdrawalId: number): MovementContext {
  return { refType: 'withdrawal', refId: withdrawalId };
}

function promotionRef(funding: PromotionFundingMove): MovementContext {
  return {
    refType: 'promotion_funding',
    refId: funding.fundingId,
    note: funding.note ?? undefined,
    createdById: funding.createdById,
  };
}
