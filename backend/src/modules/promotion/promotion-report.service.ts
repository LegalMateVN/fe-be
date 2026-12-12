import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { t } from 'src/i18n/messages';
import { DataSource } from 'typeorm';
import { SettlementStatus } from '../consultation/enums/consultation.enums';
import {
  SystemWalletCode,
  WalletTransactionType,
} from '../wallet/enums/wallet.enums';
import { VoucherCampaignStatus } from './enums/promotion.enums';
import {
  FeeWaived,
  FeeWaivedMonth,
  feesWaived,
  FeeWaiverRow,
  MIN_PAIR_CONSULTATIONS,
  VoucherCost,
  voucherCosts,
  VoucherLedgerRow,
  VoucherMonth,
  voucherPairs,
} from './promotion-report.rules';

export interface PromotionReport {
  from: Date;
  to: Date;
  vouchers: {
    total: VoucherCost;
    byMonth: VoucherMonth[];
    byCampaign: (VoucherCost & {
      campaignId: number | null;
      name: string | null;
      code: string | null;
      status: VoucherCampaignStatus | null;
      budget: number | null;
      capAtPlatformFee: boolean | null;
    })[];
    pairs: {
      clientId: number;
      clientName: string;
      clientEmail: string;
      clientDeleted: boolean;
      lawyerProfileId: number;
      lawyerName: string;
      consultations: number;
      discount: number;
      campaigns: string[];
    }[];
    pairMinimum: number;
  };
  feesWaived: {
    total: FeeWaived;
    byMonth: FeeWaivedMonth[];
    byProgramme: (FeeWaived & {
      feePromotionId: number | null;
      // Null for the new-lawyer fee (L1).
      name: string | null;
    })[];
  };
}

interface CampaignRow {
  id: number;
  name: string;
  code: string | null;
  status: VoucherCampaignStatus;
  budget: string;
  capAtPlatformFee: boolean;
}

interface ClientRow {
  id: number;
  name: string;
  email: string;
  deletedAt: Date | null;
}

// The longest range one report covers: enough for a year on year, short
// enough to stay one quick read of the ledger.
const MAX_RANGE_MS = 2 * 366 * 86_400_000;

// The promotion reports for the accountant and the admin (accountant-
// voucher.md V4): voucher costs, the pairs that used vouchers together
// often, and the fee given up to lower lawyer fees. Read-only.
@Injectable()
export class PromotionReportService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async report(from: Date, to: Date): Promise<PromotionReport> {
    if (from.getTime() >= to.getTime()) {
      throw new BadRequestException(t('promotionReport.badRange'));
    }
    if (to.getTime() - from.getTime() > MAX_RANGE_MS) {
      throw new BadRequestException(t('promotionReport.rangeTooLong'));
    }
    const [ledger, feeRows] = await Promise.all([
      this.voucherLedger(from, to),
      this.feeWaivers(from, to),
    ]);
    const costs = voucherCosts(ledger);
    const pairs = voucherPairs(ledger);
    const waived = feesWaived(feeRows);

    const campaignIds = [
      ...new Set([
        ...costs.byCampaign.map((c) => c.campaignId),
        ...pairs.flatMap((p) => p.campaignIds),
      ]),
    ].filter((id): id is number => id !== null);
    const [campaigns, clients, lawyers, programmes] = await Promise.all([
      this.campaigns(campaignIds),
      this.clients(pairs.map((p) => p.clientId)),
      this.lawyers(pairs.map((p) => p.lawyerProfileId)),
      this.programmes(
        waived.byProgramme
          .map((p) => p.feePromotionId)
          .filter((id): id is number => id !== null),
      ),
    ]);

    return {
      from,
      to,
      vouchers: {
        total: costs.total,
        byMonth: costs.byMonth,
        byCampaign: costs.byCampaign.map((cost) => {
          const campaign =
            cost.campaignId === null ? null : campaigns.get(cost.campaignId);
          return {
            ...cost,
            name: campaign?.name ?? null,
            code: campaign?.code ?? null,
            status: campaign?.status ?? null,
            budget: campaign ? Number(campaign.budget) : null,
            capAtPlatformFee: campaign?.capAtPlatformFee ?? null,
          };
        }),
        pairs: pairs.map((pair) => {
          const client = clients.get(pair.clientId);
          return {
            clientId: pair.clientId,
            clientName: client?.name ?? '',
            clientEmail: client?.email ?? '',
            clientDeleted: client?.deletedAt != null,
            lawyerProfileId: pair.lawyerProfileId,
            lawyerName: lawyers.get(pair.lawyerProfileId) ?? '',
            consultations: pair.consultations,
            discount: pair.discount,
            campaigns: pair.campaignIds.map(
              (id) =>
                campaigns.get(id)?.code ?? campaigns.get(id)?.name ?? `#${id}`,
            ),
          };
        }),
        pairMinimum: MIN_PAIR_CONSULTATIONS,
      },
      feesWaived: {
        total: waived.total,
        byMonth: waived.byMonth,
        byProgramme: waived.byProgramme.map((programme) => ({
          ...programme,
          name:
            programme.feePromotionId === null
              ? null
              : (programmes.get(programme.feePromotionId) ??
                `#${programme.feePromotionId}`),
        })),
      },
    };
  }

  // Every movement of a voucher discount on the PROMOTION fund within the
  // range, with the consultation's client, lawyer and campaign.
  private async voucherLedger(
    from: Date,
    to: Date,
  ): Promise<VoucherLedgerRow[]> {
    const rows: {
      consultationId: number;
      type: WalletTransactionType;
      amount: string;
      createdAt: Date;
      campaignId: number | null;
      clientId: number;
      lawyerProfileId: number;
    }[] = await this.dataSource.query(
      `SELECT t."refId" AS "consultationId", t."type", t."amount",
              t."createdAt", uv."campaignId", c."userId" AS "clientId",
              c."lawyerProfileId"
         FROM "WalletTransactions" t
         JOIN "Wallets" w ON w."id" = t."walletId" AND w."code" = $1
         JOIN "Consultations" c ON c."id" = t."refId"
         LEFT JOIN "UserVouchers" uv ON uv."id" = c."userVoucherId"
        WHERE t."refType" = 'consultation'
          AND t."type" IN ($2, $3)
          AND t."createdAt" >= $4 AND t."createdAt" < $5
        ORDER BY t."createdAt", t."id"`,
      [
        SystemWalletCode.PROMOTION,
        WalletTransactionType.VOUCHER_SUBSIDY,
        WalletTransactionType.VOUCHER_SUBSIDY_REFUND,
        from,
        to,
      ],
    );
    return rows.map((row) => ({
      consultationId: Number(row.consultationId),
      kind:
        row.type === WalletTransactionType.VOUCHER_SUBSIDY
          ? 'subsidy'
          : 'refund',
      amount: Number(row.amount),
      createdAt: new Date(row.createdAt),
      campaignId: row.campaignId === null ? null : Number(row.campaignId),
      clientId: Number(row.clientId),
      lawyerProfileId: Number(row.lawyerProfileId),
    }));
  }

  // Consultations completed within the range, their fee released to the
  // platform and not refunded in full, at a fee below the standard one.
  private async feeWaivers(from: Date, to: Date): Promise<FeeWaiverRow[]> {
    const rows: {
      id: number;
      price: string;
      platformFee: string;
      standardFeePercent: string;
      feePromotionId: number | null;
      lawyerProfileId: number;
      completedAt: Date;
    }[] = await this.dataSource.query(
      `SELECT c."id", c."price", c."platformFee", c."standardFeePercent",
              c."feePromotionId", c."lawyerProfileId", c."completedAt"
         FROM "Consultations" c
        WHERE c."platformFeePercent" < c."standardFeePercent"
          AND c."settlementStatus" IN ($1, $2, $3)
          AND c."completedAt" >= $4 AND c."completedAt" < $5`,
      [
        SettlementStatus.RELEASED,
        SettlementStatus.SETTLED,
        SettlementStatus.PARTIALLY_REFUNDED,
        from,
        to,
      ],
    );
    return rows.map((row) => ({
      consultationId: Number(row.id),
      price: Number(row.price),
      platformFee: Number(row.platformFee),
      standardFeePercent: Number(row.standardFeePercent),
      feePromotionId:
        row.feePromotionId === null ? null : Number(row.feePromotionId),
      lawyerProfileId: Number(row.lawyerProfileId),
      completedAt: new Date(row.completedAt),
    }));
  }

  private async campaigns(ids: number[]): Promise<Map<number, CampaignRow>> {
    if (ids.length === 0) return new Map();
    const rows: CampaignRow[] = await this.dataSource.query(
      `SELECT "id", "name", "code", "status", "budget", "capAtPlatformFee"
         FROM "VoucherCampaigns" WHERE "id" = ANY($1::int[])`,
      [ids],
    );
    return new Map(rows.map((row) => [Number(row.id), row]));
  }

  private async clients(ids: number[]): Promise<Map<number, ClientRow>> {
    if (ids.length === 0) return new Map();
    const rows: ClientRow[] = await this.dataSource.query(
      `SELECT "id", "name", "email", "deletedAt"
         FROM "Users" WHERE "id" = ANY($1::int[])`,
      [[...new Set(ids)]],
    );
    return new Map(rows.map((row) => [Number(row.id), row]));
  }

  private async lawyers(ids: number[]): Promise<Map<number, string>> {
    if (ids.length === 0) return new Map();
    const rows: { id: number; name: string }[] = await this.dataSource.query(
      `SELECT p."id", u."name"
         FROM "LawyerProfiles" p JOIN "Users" u ON u."id" = p."userId"
        WHERE p."id" = ANY($1::int[])`,
      [[...new Set(ids)]],
    );
    return new Map(rows.map((row) => [Number(row.id), row.name]));
  }

  private async programmes(ids: number[]): Promise<Map<number, string>> {
    if (ids.length === 0) return new Map();
    const rows: { id: number; name: string }[] = await this.dataSource.query(
      `SELECT "id", "name" FROM "LawyerFeePromotions" WHERE "id" = ANY($1::int[])`,
      [ids],
    );
    return new Map(rows.map((row) => [Number(row.id), row.name]));
  }
}
