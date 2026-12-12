import {
  feesWaived,
  FeeWaiverRow,
  vietnamMonth,
  VoucherLedgerRow,
  voucherCosts,
  voucherPairs,
  waivedFee,
} from './promotion-report.rules';

const at = (iso: string) => new Date(iso);

function subsidy(
  consultationId: number,
  amount: number,
  createdAt: string,
  extra: Partial<VoucherLedgerRow> = {},
): VoucherLedgerRow {
  return {
    consultationId,
    kind: 'subsidy',
    amount,
    createdAt: at(createdAt),
    campaignId: 1,
    clientId: 10,
    lawyerProfileId: 20,
    ...extra,
  };
}

function refund(
  consultationId: number,
  amount: number,
  createdAt: string,
  extra: Partial<VoucherLedgerRow> = {},
): VoucherLedgerRow {
  return {
    ...subsidy(consultationId, amount, createdAt, extra),
    kind: 'refund',
  };
}

describe('vietnamMonth', () => {
  it('takes the month in Vietnam time', () => {
    // 30/11 23:30 UTC is already 1/12 in Vietnam.
    expect(vietnamMonth(at('2026-11-30T17:30:00Z'))).toBe('2026-12');
    expect(vietnamMonth(at('2026-11-30T16:59:00Z'))).toBe('2026-11');
  });
});

describe('voucherCosts', () => {
  it('nets refunds off, by month of each movement and by campaign', () => {
    const { total, byMonth, byCampaign } = voucherCosts([
      subsidy(1, 50_000, '2026-11-10T03:00:00Z'),
      subsidy(2, 30_000, '2026-11-12T03:00:00Z', { campaignId: 2 }),
      // Consultation 2 was cancelled in December: all of it came back.
      refund(2, 30_000, '2026-12-01T03:00:00Z', { campaignId: 2 }),
      subsidy(3, 20_000, '2026-12-05T03:00:00Z'),
      // A dispute gave part of 3 back.
      refund(3, 5_000, '2026-12-08T03:00:00Z'),
    ]);
    expect(total).toEqual({
      subsidized: 100_000,
      returned: 35_000,
      cost: 65_000,
      consultations: 2,
    });
    expect(byMonth).toEqual([
      {
        month: '2026-12',
        subsidized: 20_000,
        returned: 35_000,
        cost: -15_000,
        consultations: 1,
      },
      {
        month: '2026-11',
        subsidized: 80_000,
        returned: 0,
        cost: 80_000,
        consultations: 1,
      },
    ]);
    expect(byCampaign).toEqual([
      {
        campaignId: 1,
        subsidized: 70_000,
        returned: 5_000,
        cost: 65_000,
        consultations: 2,
      },
      {
        campaignId: 2,
        subsidized: 30_000,
        returned: 30_000,
        cost: 0,
        consultations: 0,
      },
    ]);
  });
});

describe('voucherPairs', () => {
  it('lists pairs with two or more consultations the fund still bears', () => {
    const pairs = voucherPairs([
      subsidy(1, 50_000, '2026-12-01T03:00:00Z'),
      subsidy(2, 40_000, '2026-12-02T03:00:00Z', { campaignId: 2 }),
      subsidy(3, 30_000, '2026-12-03T03:00:00Z'),
      // Fully refunded: does not count.
      subsidy(4, 30_000, '2026-12-04T03:00:00Z', { clientId: 11 }),
      refund(4, 30_000, '2026-12-04T05:00:00Z', { clientId: 11 }),
      subsidy(5, 30_000, '2026-12-05T03:00:00Z', { clientId: 11 }),
      // Another pair, once only.
      subsidy(6, 10_000, '2026-12-06T03:00:00Z', { lawyerProfileId: 21 }),
    ]);
    expect(pairs).toEqual([
      {
        clientId: 10,
        lawyerProfileId: 20,
        consultations: 3,
        discount: 120_000,
        campaignIds: [1, 2],
      },
    ]);
  });
});

describe('fees waived', () => {
  const row = (extra: Partial<FeeWaiverRow> = {}): FeeWaiverRow => ({
    consultationId: 1,
    price: 500_000,
    // 7% of 500k
    platformFee: 35_000,
    standardFeePercent: 10,
    feePromotionId: null,
    lawyerProfileId: 20,
    completedAt: at('2026-12-10T03:00:00Z'),
    ...extra,
  });

  it('is the standard fee less the fee charged', () => {
    expect(waivedFee(row())).toBe(15_000);
    // Fee rounding follows splitPrice: 10% of 333.333 is 33.333.
    expect(waivedFee(row({ price: 333_333, platformFee: 23_333 }))).toBe(
      10_000,
    );
    expect(waivedFee(row({ platformFee: 60_000 }))).toBe(0);
  });

  it('adds up by month and by programme, counting lawyers once', () => {
    const { total, byMonth, byProgramme } = feesWaived([
      row(),
      row({ consultationId: 2 }),
      row({
        consultationId: 3,
        feePromotionId: 7,
        platformFee: 25_000,
        lawyerProfileId: 21,
        completedAt: at('2026-11-20T03:00:00Z'),
      }),
      // Charged the standard fee after all: left out.
      row({ consultationId: 4, platformFee: 50_000 }),
    ]);
    expect(total).toEqual({ waived: 55_000, consultations: 3, lawyers: 2 });
    expect(byMonth).toEqual([
      { month: '2026-12', waived: 30_000, consultations: 2, lawyers: 1 },
      { month: '2026-11', waived: 25_000, consultations: 1, lawyers: 1 },
    ]);
    expect(byProgramme).toEqual([
      { feePromotionId: null, waived: 30_000, consultations: 2, lawyers: 1 },
      { feePromotionId: 7, waived: 25_000, consultations: 1, lawyers: 1 },
    ]);
  });
});
