import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PageOptionsDto, Paginated, paginate } from 'src/common/pagination';
import { Repository } from 'typeorm';
import { whereAwaitingOutcome } from '../consultation/consultation.service';
import { Consultation } from '../consultation/entities/consultation.entity';
import { SettlementStatus } from '../consultation/enums/consultation.enums';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import { Wallet } from '../wallet/entities/wallet.entity';
import {
  SystemWalletCode,
  TransactionDirection,
  WalletTransactionType,
} from '../wallet/enums/wallet.enums';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import { WithdrawalStatus } from '../withdrawal/enums/withdrawal.enums';
import { FinanceTransactionQueryDto } from './dto/finance.dto';
import {
  FinanceSummary,
  FinanceTransaction,
  HeldConsultation,
  toFinanceTransaction,
  toHeldConsultation,
} from './finance.mapper';

// Reads the platform's money for the admin screens (phase2-data-model.md
// §6). Read-only: nothing here moves money, it only adds up what the ledger
// and the wallets already say.
@Injectable()
export class FinanceService {
  constructor(
    @InjectRepository(Wallet)
    private readonly walletRepository: Repository<Wallet>,
    @InjectRepository(WalletTransaction)
    private readonly transactionRepository: Repository<WalletTransaction>,
    @InjectRepository(WithdrawalRequest)
    private readonly withdrawalRepository: Repository<WithdrawalRequest>,
    @InjectRepository(Consultation)
    private readonly consultationRepository: Repository<Consultation>,
  ) {}

  async getSummary(): Promise<FinanceSummary> {
    const [wallets, moved, pending, overdue] = await Promise.all([
      this.walletBalances(),
      this.movedByType(),
      this.pendingWithdrawals(),
      this.overdueConsultations(),
    ]);

    const totalTopup = moved(
      WalletTransactionType.TOPUP,
      TransactionDirection.CREDIT,
    );
    const totalWithdrawalPayout = moved(
      WalletTransactionType.WITHDRAWAL_PAYOUT,
      TransactionDirection.DEBIT,
    );
    const totalAccountDeletionRefund = moved(
      WalletTransactionType.ACCOUNT_DELETION_REFUND,
      TransactionDirection.DEBIT,
    );
    // An adjustment is a single row either way, so the net is credits minus
    // debits.
    const netAdjustment =
      moved(WalletTransactionType.ADJUSTMENT, TransactionDirection.CREDIT) -
      moved(WalletTransactionType.ADJUSTMENT, TransactionDirection.DEBIT);

    // Money put into the promotion fund from outside the system (PayOS or a
    // recorded bank transfer, accountant-voucher.md § B2) enters like a
    // top-up; moves between the fund and revenue stay inside.
    const totalPromotionFunding = moved(
      WalletTransactionType.PROMOTION_FUNDING,
      TransactionDirection.CREDIT,
    );
    const walletsTotal = wallets.total;
    const expectedTotal =
      totalTopup +
      totalPromotionFunding +
      netAdjustment -
      totalWithdrawalPayout -
      totalAccountDeletionRefund;

    return {
      escrowBalance: wallets.escrow,
      platformRevenue: wallets.revenue,
      ownerBalance: wallets.ownerBalance,
      ownerPendingBalance: wallets.ownerPending,
      totalTopup,
      totalWithdrawalPayout,
      totalAccountDeletionRefund,
      netAdjustment,
      // Fees reach PLATFORM_REVENUE; the wallet's balance is what is left
      // after any dispute refunds, so the gross is counted from the ledger.
      totalPlatformFee: moved(
        WalletTransactionType.PLATFORM_FEE,
        TransactionDirection.CREDIT,
      ),
      pendingWithdrawalCount: pending.count,
      pendingWithdrawalAmount: pending.amount,
      overdueConsultationCount: overdue.count,
      overdueConsultationAmount: overdue.amount,
      walletsTotal,
      expectedTotal,
      balanced: walletsTotal === expectedTotal,
    };
  }

  async getTransactions(
    query: FinanceTransactionQueryDto,
  ): Promise<Paginated<FinanceTransaction>> {
    const qb = this.transactionRepository
      .createQueryBuilder('transaction')
      // withDeleted first, so it also covers the owner joined below: a
      // deleted owner's history is exactly what an admin looks at when
      // sorting out a forced deletion.
      .withDeleted()
      .innerJoinAndSelect('transaction.wallet', 'wallet')
      .leftJoinAndSelect('wallet.user', 'user')
      .orderBy('transaction.createdAt', 'DESC')
      .addOrderBy('transaction.id', 'DESC');

    if (query.type) {
      qb.andWhere('transaction.type = :type', { type: query.type });
    }
    if (query.userId) {
      qb.andWhere('wallet.userId = :userId', { userId: query.userId });
    }
    if (query.from) {
      qb.andWhere('transaction.createdAt >= :from', { from: query.from });
    }
    if (query.to) {
      qb.andWhere('transaction.createdAt < :to', { to: query.to });
    }

    const { items, meta } = await paginate(qb, query);
    return { items: items.map(toFinanceTransaction), meta };
  }

  // Every consultation still holding its price, earliest ending first. That
  // ordering puts the admin's queue on top without a sort expression: a
  // consultation whose time is up has an endAt in the past, so the longest
  // overdue leads and the ones still to come follow in date order.
  async getHeldConsultations(
    query: PageOptionsDto,
  ): Promise<Paginated<HeldConsultation>> {
    const now = new Date();
    const qb = this.consultationRepository
      .createQueryBuilder('consultation')
      // withDeleted first: a held consultation whose client was deleted is
      // exactly the money an admin is looking for.
      .withDeleted()
      .innerJoinAndSelect('consultation.user', 'client')
      .innerJoinAndSelect('consultation.lawyerProfile', 'lawyerProfile')
      .innerJoinAndSelect('lawyerProfile.user', 'lawyer')
      .where('consultation.settlementStatus = :held', {
        held: SettlementStatus.HELD,
      })
      .orderBy('consultation.endAt', 'ASC')
      .addOrderBy('consultation.id', 'ASC');

    const { items, meta } = await paginate(qb, query);
    return { items: items.map((item) => toHeldConsultation(item, now)), meta };
  }

  // The time is up and the outcome never came: the money is stuck until
  // someone intervenes.
  private async overdueConsultations(): Promise<{
    count: number;
    amount: number;
  }> {
    const row = await whereAwaitingOutcome(
      this.consultationRepository.createQueryBuilder('consultation'),
      new Date(),
    )
      .select('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(consultation.price), 0)', 'amount')
      .getRawOne<{ count: string; amount: string }>();
    return {
      count: Number(row?.count ?? 0),
      amount: Number(row?.amount ?? 0),
    };
  }

  // One pass over the wallets: the two system ones by code, everyone
  // else's added up.
  private async walletBalances() {
    const wallets = await this.walletRepository.find();
    const of = (code: SystemWalletCode) =>
      wallets.find((wallet) => wallet.code === code)?.balance ?? 0;
    const owners = wallets.filter((wallet) => wallet.userId !== null);
    return {
      escrow: of(SystemWalletCode.ESCROW),
      revenue: of(SystemWalletCode.PLATFORM_REVENUE),
      ownerBalance: sum(owners.map((wallet) => wallet.balance)),
      ownerPending: sum(owners.map((wallet) => wallet.pendingBalance)),
      total: sum(
        wallets.map((wallet) => wallet.balance + wallet.pendingBalance),
      ),
    };
  }

  // Every (type, direction) total in one query, so the summary is a single
  // scan of the ledger however many types there are.
  private async movedByType() {
    const rows = await this.transactionRepository
      .createQueryBuilder('transaction')
      .select('transaction.type', 'type')
      .addSelect('transaction.direction', 'direction')
      .addSelect('SUM(transaction.amount)', 'total')
      .groupBy('transaction.type')
      .addGroupBy('transaction.direction')
      .getRawMany<{ type: string; direction: string; total: string }>();
    const totals = new Map(
      rows.map((row) => [`${row.type}:${row.direction}`, Number(row.total)]),
    );
    return (type: WalletTransactionType, direction: TransactionDirection) =>
      totals.get(`${type}:${direction}`) ?? 0;
  }

  private async pendingWithdrawals() {
    const row = await this.withdrawalRepository
      .createQueryBuilder('request')
      .select('COUNT(*)', 'count')
      .addSelect('COALESCE(SUM(request.amount), 0)', 'amount')
      .where('request.status = :status', {
        status: WithdrawalStatus.PENDING,
      })
      .getRawOne<{ count: string; amount: string }>();
    return {
      count: Number(row?.count ?? 0),
      amount: Number(row?.amount ?? 0),
    };
  }
}

function sum(amounts: number[]): number {
  return amounts.reduce((total, amount) => total + amount, 0);
}
