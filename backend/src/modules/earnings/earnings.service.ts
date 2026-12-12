import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Paginated, paginate } from 'src/common/pagination';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { SettlementStatus } from '../consultation/enums/consultation.enums';
import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import {
  SystemWalletCode,
  TransactionDirection,
  WalletTransactionType,
} from '../wallet/enums/wallet.enums';
import { WalletService } from '../wallet/wallet.service';
import { QueryEarningsDto } from './dto/earnings.dto';
import {
  EarningsPeriod,
  EarningsPeriodTotal,
  EarningsRow,
  EarningsSummary,
  toEarningsRow,
} from './earnings.mapper';

// Money still held for a consultation that hasn't finished — the client's
// until it does, so it is reported apart from what was earned.
const UPCOMING = [SettlementStatus.HELD];

// Every state in which a consultation has money worth showing the lawyer.
// A refunded one is listed too: it either never ran, or a dispute took the
// earning back, and both are things the lawyer needs to see on the page
// that explains their balance.
const LISTED = [
  SettlementStatus.RELEASED,
  SettlementStatus.SETTLED,
  SettlementStatus.PARTIALLY_REFUNDED,
  SettlementStatus.REFUNDED,
  ...UPCOMING,
];

// Read-only views of a lawyer's own earnings (phase2-data-model.md §6).
// Nothing here moves money: the balances come from WalletService and the
// rest is what the consultations already recorded.
@Injectable()
export class EarningsService {
  constructor(
    @InjectRepository(Consultation)
    private readonly consultationRepository: Repository<Consultation>,
    @InjectRepository(WalletTransaction)
    private readonly transactionRepository: Repository<WalletTransaction>,
    private readonly walletService: WalletService,
  ) {}

  async getSummary(lawyerUserId: number): Promise<EarningsSummary> {
    const [wallet, earned, totalFee, upcoming, nextSettleAt] =
      await Promise.all([
        this.walletService.getSummary(lawyerUserId),
        this.earnedFromLedger(lawyerUserId),
        this.feeFromLedger(lawyerUserId),
        this.upcomingTotals(lawyerUserId),
        this.nextSettleAt(lawyerUserId),
      ]);

    return {
      available: wallet.balance,
      pending: wallet.pendingBalance,
      nextSettleAt,
      totalEarned: earned.amount,
      totalFee,
      completedCount: earned.count,
      upcomingEarning: upcoming.earning,
      upcomingCount: upcoming.count,
    };
  }

  // Newest first by the consultation's own date: the money events follow
  // it, and it is the date the lawyer recognises a row by.
  async getRows(
    lawyerUserId: number,
    query: QueryEarningsDto,
  ): Promise<Paginated<EarningsRow>> {
    const qb = this.baseQuery(lawyerUserId)
      // withDeleted before the join: the client's account may be gone, and
      // the lawyer still keeps the record of what they earned (§7).
      .withDeleted()
      .innerJoinAndSelect('consultation.user', 'client')
      .leftJoinAndSelect('consultation.feePromotion', 'feePromotion')
      .andWhere('consultation.settlementStatus IN (:...statuses)', {
        statuses: query.settlementStatus ? [query.settlementStatus] : LISTED,
      })
      .orderBy('consultation.startAt', 'DESC')
      .addOrderBy('consultation.id', 'DESC');

    const { items, meta } = await paginate(qb, query);
    return { items: items.map(toEarningsRow), meta };
  }

  // The same two sums as the summary (earned, fee), per day, week or month
  // of the ledger rows inside [start, end), so the AI assistant can answer
  // "this month against last month" with the numbers the page would show
  // (staff-ai-assistant.md §5). Periods are Vietnam-time calendar days,
  // ISO weeks (starting Monday) or months, keyed "YYYY-MM-DD" / "YYYY-MM".
  async getPeriodTotals(
    lawyerUserId: number,
    start: Date,
    end: Date,
    groupBy: EarningsPeriod,
  ): Promise<EarningsPeriodTotal[]> {
    const period = `to_char(date_trunc('${groupBy}', row.createdAt AT TIME ZONE 'Asia/Ho_Chi_Minh'), '${groupBy === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD'}')`;
    const inRange = (qb: SelectQueryBuilder<WalletTransaction>) =>
      qb
        .andWhere('row.createdAt >= :start', { start })
        .andWhere('row.createdAt < :end', { end })
        .select(period, 'period')
        .groupBy('period');

    const mine = this.baseQuery(lawyerUserId).select('consultation.id');
    const [earnedRows, feeRows] = await Promise.all([
      inRange(this.ledgerQuery())
        .innerJoin('wallet.user', 'owner')
        .andWhere('owner.id = :lawyerUserId', { lawyerUserId })
        .addSelect(
          `COALESCE(SUM(CASE
             WHEN row.type = :release AND row.direction = :credit THEN row.amount
             WHEN row.type = :refund AND row.direction = :debit THEN -row.amount
             ELSE 0 END), 0)`,
          'earned',
        )
        .addSelect(
          'COUNT(*) FILTER (WHERE row.type = :release AND row.direction = :credit)',
          'count',
        )
        .setParameters({
          release: WalletTransactionType.CONSULTATION_RELEASE,
          refund: WalletTransactionType.CONSULTATION_REFUND,
          credit: TransactionDirection.CREDIT,
          debit: TransactionDirection.DEBIT,
        })
        .getRawMany<{ period: string; earned: string; count: string }>(),
      inRange(this.ledgerQuery())
        .andWhere('wallet.code = :revenue', {
          revenue: SystemWalletCode.PLATFORM_REVENUE,
        })
        .andWhere(`row.refId IN (${mine.getQuery()})`)
        .addSelect(
          `COALESCE(SUM(CASE
             WHEN row.type = :fee AND row.direction = :credit THEN row.amount
             WHEN row.type = :refund AND row.direction = :debit THEN -row.amount
             ELSE 0 END), 0)`,
          'fee',
        )
        .setParameters({
          ...mine.getParameters(),
          fee: WalletTransactionType.PLATFORM_FEE,
          refund: WalletTransactionType.CONSULTATION_REFUND,
          credit: TransactionDirection.CREDIT,
          debit: TransactionDirection.DEBIT,
        })
        .getRawMany<{ period: string; fee: string }>(),
    ]);

    const totals = new Map<string, EarningsPeriodTotal>();
    const at = (period: string) => {
      let total = totals.get(period);
      if (!total) {
        total = { period, earned: 0, fee: 0, releasedCount: 0 };
        totals.set(period, total);
      }
      return total;
    };
    for (const row of earnedRows) {
      const total = at(row.period);
      total.earned = Number(row.earned);
      total.releasedCount = Number(row.count);
    }
    for (const row of feeRows) {
      at(row.period).fee = Number(row.fee);
    }
    return [...totals.values()].sort((a, b) =>
      a.period.localeCompare(b.period),
    );
  }

  // What the lawyer has actually been paid, read off their own ledger
  // rather than added up from the consultations: a dispute can take part
  // of an earning back after it was released (§6), and only the ledger
  // knows how much of it the lawyer kept. Those take-backs are the one
  // kind of consultation_refund that debits a lawyer's wallet — an
  // ordinary refund comes out of ESCROW.
  private async earnedFromLedger(
    lawyerUserId: number,
  ): Promise<{ amount: number; count: number }> {
    const row = await this.ledgerQuery()
      .innerJoin('wallet.user', 'owner')
      .where('owner.id = :lawyerUserId', { lawyerUserId })
      .select(
        `COALESCE(SUM(CASE
           WHEN row.type = :release AND row.direction = :credit THEN row.amount
           WHEN row.type = :refund AND row.direction = :debit THEN -row.amount
           ELSE 0 END), 0)`,
        'amount',
      )
      .addSelect(
        'COUNT(*) FILTER (WHERE row.type = :release AND row.direction = :credit)',
        'count',
      )
      .setParameters({
        release: WalletTransactionType.CONSULTATION_RELEASE,
        refund: WalletTransactionType.CONSULTATION_REFUND,
        credit: TransactionDirection.CREDIT,
        debit: TransactionDirection.DEBIT,
      })
      .getRawOne<{ amount: string; count: string }>();

    return {
      amount: Number(row?.amount ?? 0),
      count: Number(row?.count ?? 0),
    };
  }

  // The fee the platform kept out of this lawyer's consultations, net of
  // what a dispute gave back. It lives on PLATFORM_REVENUE, so the rows
  // are found by the consultations they belong to.
  private async feeFromLedger(lawyerUserId: number): Promise<number> {
    const mine = this.baseQuery(lawyerUserId).select('consultation.id');
    const row = await this.ledgerQuery()
      .where('wallet.code = :revenue', {
        revenue: SystemWalletCode.PLATFORM_REVENUE,
      })
      .andWhere(`row.refId IN (${mine.getQuery()})`)
      .select(
        `COALESCE(SUM(CASE
           WHEN row.type = :fee AND row.direction = :credit THEN row.amount
           WHEN row.type = :refund AND row.direction = :debit THEN -row.amount
           ELSE 0 END), 0)`,
        'total',
      )
      .setParameters({
        ...mine.getParameters(),
        fee: WalletTransactionType.PLATFORM_FEE,
        refund: WalletTransactionType.CONSULTATION_REFUND,
        credit: TransactionDirection.CREDIT,
        debit: TransactionDirection.DEBIT,
      })
      .getRawOne<{ total: string }>();

    return Number(row?.total ?? 0);
  }

  // Price held for consultations that haven't finished: still the
  // client's, so it is counted from the consultations and kept apart from
  // anything the ledger says was earned.
  private async upcomingTotals(
    lawyerUserId: number,
  ): Promise<{ earning: number; count: number }> {
    const row = await this.baseQuery(lawyerUserId)
      .andWhere('consultation.settlementStatus IN (:...statuses)', {
        statuses: UPCOMING,
      })
      .select('COALESCE(SUM(consultation.lawyerEarning), 0)', 'earning')
      .addSelect('COUNT(*)', 'count')
      .getRawOne<{ earning: string; count: string }>();

    return {
      earning: Number(row?.earning ?? 0),
      count: Number(row?.count ?? 0),
    };
  }

  private ledgerQuery() {
    return this.transactionRepository
      .createQueryBuilder('row')
      .innerJoin('row.wallet', 'wallet')
      .andWhere('row.refType = :refType', { refType: 'consultation' });
  }

  // The soonest earning still waiting out its dispute window, so the page
  // can say when the pending balance arrives.
  private async nextSettleAt(lawyerUserId: number): Promise<Date | null> {
    const next = await this.baseQuery(lawyerUserId)
      .andWhere('consultation.settlementStatus = :released', {
        released: SettlementStatus.RELEASED,
      })
      .andWhere('consultation.settleAt IS NOT NULL')
      .orderBy('consultation.settleAt', 'ASC')
      .getOne();
    return next?.settleAt ?? null;
  }

  private baseQuery(lawyerUserId: number) {
    return this.consultationRepository
      .createQueryBuilder('consultation')
      .innerJoin('consultation.lawyerProfile', 'lawyerProfile')
      .where('lawyerProfile.userId = :lawyerUserId', { lawyerUserId });
  }
}
