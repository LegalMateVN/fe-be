import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Paginated, paginate } from 'src/common/pagination';
import { Repository } from 'typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { SettlementStatus } from '../consultation/enums/consultation.enums';
import { WalletService } from '../wallet/wallet.service';
import { QueryEarningsDto } from './dto/earnings.dto';
import { EarningsRow, EarningsSummary, toEarningsRow } from './earnings.mapper';

// Earned over all time: the money has left ESCROW for the lawyer, whether
// or not the dispute window has run out.
const EARNED = [SettlementStatus.RELEASED, SettlementStatus.SETTLED];

// Money still held for a consultation that hasn't finished — the client's
// until it does, so it is reported apart from what was earned.
const UPCOMING = [SettlementStatus.HELD];

// Everything the earnings page lists, in the order the page shows them.
const LISTED = [...EARNED, ...UPCOMING];

// Read-only views of a lawyer's own earnings (phase2-data-model.md §6).
// Nothing here moves money: the balances come from WalletService and the
// rest is what the consultations already recorded.
@Injectable()
export class EarningsService {
  constructor(
    @InjectRepository(Consultation)
    private readonly consultationRepository: Repository<Consultation>,
    private readonly walletService: WalletService,
  ) {}

  async getSummary(lawyerUserId: number): Promise<EarningsSummary> {
    const [wallet, earned, upcoming, nextSettleAt] = await Promise.all([
      this.walletService.getSummary(lawyerUserId),
      this.totals(lawyerUserId, EARNED),
      this.totals(lawyerUserId, UPCOMING),
      this.nextSettleAt(lawyerUserId),
    ]);

    return {
      available: wallet.balance,
      pending: wallet.pendingBalance,
      nextSettleAt,
      totalEarned: earned.earning,
      totalFee: earned.fee,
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
      .andWhere('consultation.settlementStatus IN (:...statuses)', {
        statuses: query.settlementStatus ? [query.settlementStatus] : LISTED,
      })
      .orderBy('consultation.startAt', 'DESC')
      .addOrderBy('consultation.id', 'DESC');

    const { items, meta } = await paginate(qb, query);
    return { items: items.map(toEarningsRow), meta };
  }

  // One row of totals for the given settlement states.
  private async totals(
    lawyerUserId: number,
    statuses: SettlementStatus[],
  ): Promise<{ earning: number; fee: number; count: number }> {
    const row = await this.baseQuery(lawyerUserId)
      .andWhere('consultation.settlementStatus IN (:...statuses)', { statuses })
      .select('COALESCE(SUM(consultation.lawyerEarning), 0)', 'earning')
      .addSelect('COALESCE(SUM(consultation.platformFee), 0)', 'fee')
      .addSelect('COUNT(*)', 'count')
      .getRawOne<{ earning: string; fee: string; count: string }>();

    return {
      earning: Number(row?.earning ?? 0),
      fee: Number(row?.fee ?? 0),
      count: Number(row?.count ?? 0),
    };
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
