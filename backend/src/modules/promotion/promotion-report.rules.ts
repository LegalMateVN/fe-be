// The promotion reports (accountant-voucher.md V4, § B6, B7, B8): what
// vouchers cost the fund, by month and by campaign; the client–lawyer pairs
// that used vouchers together again and again; and the platform fee given
// up to lower lawyer fees, by month and by programme. Pure: rows in,
// figures out, so they are unit-tested directly (promotion-report.rules.spec.ts).
import { splitPrice } from '../consultation/consultation-booking.rules';

// Asia/Ho_Chi_Minh has no DST, so a fixed offset is exact.
const VN_OFFSET_MS = 7 * 3_600_000;

// A client–lawyer pair is listed from this many voucher consultations up:
// once is what a voucher is for.
export const MIN_PAIR_CONSULTATIONS = 2;

// "2026-12": the month of this moment in Vietnam.
export function vietnamMonth(at: Date): string {
  return new Date(at.getTime() + VN_OFFSET_MS).toISOString().slice(0, 7);
}

// ── Vouchers ─────────────────────────────────────────────────────────────

// One movement on the PROMOTION fund for a consultation: the discount paid
// into ESCROW at hire time, or (part of) it coming back on a refund.
export interface VoucherLedgerRow {
  consultationId: number;
  kind: 'subsidy' | 'refund';
  amount: number;
  createdAt: Date;
  campaignId: number | null;
  clientId: number;
  lawyerProfileId: number;
}

export interface VoucherCost {
  // Paid out of the fund, what came back, and the difference: the cost.
  subsidized: number;
  returned: number;
  cost: number;
  // Consultations whose discount the fund still bears (net above zero).
  consultations: number;
}

export interface VoucherMonth extends VoucherCost {
  month: string;
}

export interface VoucherCampaignCost extends VoucherCost {
  campaignId: number | null;
}

export interface VoucherPair {
  clientId: number;
  lawyerProfileId: number;
  consultations: number;
  discount: number;
  campaignIds: number[];
}

function emptyCost(): VoucherCost {
  return { subsidized: 0, returned: 0, cost: 0, consultations: 0 };
}

function add(cost: VoucherCost, row: VoucherLedgerRow): void {
  if (row.kind === 'subsidy') cost.subsidized += row.amount;
  else cost.returned += row.amount;
  cost.cost = cost.subsidized - cost.returned;
}

// What each consultation still costs the fund, over the rows given.
function netByConsultation(rows: VoucherLedgerRow[]): Map<number, number> {
  const net = new Map<number, number>();
  for (const row of rows) {
    const signed = row.kind === 'subsidy' ? row.amount : -row.amount;
    net.set(row.consultationId, (net.get(row.consultationId) ?? 0) + signed);
  }
  return net;
}

// Totals, by month (of each movement: a refund lowers the month it came
// back in) and by campaign. A consultation counts once, in the month its
// discount was paid, while the fund still bears some of it.
export function voucherCosts(rows: VoucherLedgerRow[]): {
  total: VoucherCost;
  byMonth: VoucherMonth[];
  byCampaign: VoucherCampaignCost[];
} {
  const net = netByConsultation(rows);
  const total = emptyCost();
  const months = new Map<string, VoucherMonth>();
  const campaigns = new Map<number | null, VoucherCampaignCost>();
  const counted = new Set<number>();

  for (const row of rows) {
    const month = vietnamMonth(row.createdAt);
    const byMonth =
      months.get(month) ??
      months.set(month, { month, ...emptyCost() }).get(month)!;
    const byCampaign =
      campaigns.get(row.campaignId) ??
      campaigns
        .set(row.campaignId, { campaignId: row.campaignId, ...emptyCost() })
        .get(row.campaignId)!;
    for (const cost of [total, byMonth, byCampaign]) add(cost, row);

    if (
      row.kind === 'subsidy' &&
      (net.get(row.consultationId) ?? 0) > 0 &&
      !counted.has(row.consultationId)
    ) {
      counted.add(row.consultationId);
      total.consultations += 1;
      byMonth.consultations += 1;
      byCampaign.consultations += 1;
    }
  }

  return {
    total,
    byMonth: [...months.values()].sort((a, b) =>
      b.month.localeCompare(a.month),
    ),
    byCampaign: [...campaigns.values()].sort((a, b) => b.cost - a.cost),
  };
}

// Client–lawyer pairs with at least MIN_PAIR_CONSULTATIONS consultations
// the fund still bears a discount for: worth a look when a campaign has
// its cap at the platform fee turned off (§ B6). Most first.
export function voucherPairs(
  rows: VoucherLedgerRow[],
  min = MIN_PAIR_CONSULTATIONS,
): VoucherPair[] {
  const net = netByConsultation(rows);
  const seen = new Set<number>();
  const pairs = new Map<string, VoucherPair>();
  for (const row of rows) {
    if (seen.has(row.consultationId)) continue;
    const discount = net.get(row.consultationId) ?? 0;
    if (discount <= 0) continue;
    seen.add(row.consultationId);
    const key = `${row.clientId}:${row.lawyerProfileId}`;
    const pair =
      pairs.get(key) ??
      pairs
        .set(key, {
          clientId: row.clientId,
          lawyerProfileId: row.lawyerProfileId,
          consultations: 0,
          discount: 0,
          campaignIds: [],
        })
        .get(key)!;
    pair.consultations += 1;
    pair.discount += discount;
    if (row.campaignId !== null && !pair.campaignIds.includes(row.campaignId)) {
      pair.campaignIds.push(row.campaignId);
    }
  }
  return [...pairs.values()]
    .filter((pair) => pair.consultations >= min)
    .sort(
      (a, b) => b.consultations - a.consultations || b.discount - a.discount,
    );
}

// ── Lower lawyer fees ────────────────────────────────────────────────────

// A completed consultation charged less than the standard fee.
export interface FeeWaiverRow {
  consultationId: number;
  price: number;
  platformFee: number;
  standardFeePercent: number;
  // Null: the new-lawyer fee (L1); otherwise the programme (L2).
  feePromotionId: number | null;
  lawyerProfileId: number;
  completedAt: Date;
}

export interface FeeWaived {
  // The standard fee less the fee charged, summed.
  waived: number;
  consultations: number;
  lawyers: number;
}

export interface FeeWaivedMonth extends FeeWaived {
  month: string;
}

export interface FeeWaivedProgramme extends FeeWaived {
  feePromotionId: number | null;
}

// What the platform gave up on one consultation (accountant-voucher.md
// § 0.3, "L1 → V4"): the fee the standard percentage would have taken from
// the same price, less what was charged. Never below zero. On the price
// and fee the consultation was hired at: a dispute refunded in part later
// moves money in the wallets but not these columns, so it still counts in
// full (said on the page and in the plan).
export function waivedFee(row: FeeWaiverRow): number {
  const standard = splitPrice(row.price, row.standardFeePercent).platformFee;
  return Math.max(0, standard - row.platformFee);
}

function emptyWaived(): FeeWaived & { lawyerIds: Set<number> } {
  return { waived: 0, consultations: 0, lawyers: 0, lawyerIds: new Set() };
}

// Totals, by month of completion and by programme.
export function feesWaived(rows: FeeWaiverRow[]): {
  total: FeeWaived;
  byMonth: FeeWaivedMonth[];
  byProgramme: FeeWaivedProgramme[];
} {
  const total = emptyWaived();
  const months = new Map<string, ReturnType<typeof emptyWaived>>();
  const programmes = new Map<number | null, ReturnType<typeof emptyWaived>>();
  for (const row of rows) {
    const waived = waivedFee(row);
    if (waived <= 0) continue;
    const month = vietnamMonth(row.completedAt);
    const byMonth =
      months.get(month) ?? months.set(month, emptyWaived()).get(month)!;
    const byProgramme =
      programmes.get(row.feePromotionId) ??
      programmes
        .set(row.feePromotionId, emptyWaived())
        .get(row.feePromotionId)!;
    for (const sum of [total, byMonth, byProgramme]) {
      sum.waived += waived;
      sum.consultations += 1;
      sum.lawyerIds.add(row.lawyerProfileId);
      sum.lawyers = sum.lawyerIds.size;
    }
  }
  const plain = ({ waived, consultations, lawyers }: FeeWaived) => ({
    waived,
    consultations,
    lawyers,
  });
  return {
    total: plain(total),
    byMonth: [...months.entries()]
      .map(([month, sum]) => ({ month, ...plain(sum) }))
      .sort((a, b) => b.month.localeCompare(a.month)),
    byProgramme: [...programmes.entries()]
      .map(([feePromotionId, sum]) => ({ feePromotionId, ...plain(sum) }))
      .sort((a, b) => b.waived - a.waived),
  };
}
