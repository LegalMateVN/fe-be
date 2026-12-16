import { VoucherDiscountType } from './enums/promotion.enums';
import {
  CampaignDraft,
  committedAmount,
  computeVoucherDiscount,
  findCampaignViolation,
  freeFundAmount,
  normalizeVoucherCode,
  VoucherTerms,
} from './voucher.rules';

const percent = (
  value: number,
  overrides: Partial<VoucherTerms> = {},
): VoucherTerms => ({
  discountType: VoucherDiscountType.PERCENT,
  discountValue: value,
  maxDiscount: null,
  minPrice: 0,
  capAtPlatformFee: true,
  ...overrides,
});

const fixed = (
  value: number,
  overrides: Partial<VoucherTerms> = {},
): VoucherTerms => ({
  discountType: VoucherDiscountType.FIXED,
  discountValue: value,
  maxDiscount: null,
  minPrice: 0,
  capAtPlatformFee: true,
  ...overrides,
});

describe('computeVoucherDiscount', () => {
  // Service 500.000đ, fee 10% = 50.000đ (§ B2's example).
  it('takes a fixed amount off, up to the platform fee', () => {
    expect(computeVoucherDiscount(fixed(50_000), 500_000, 50_000)).toBe(50_000);
    expect(computeVoucherDiscount(fixed(80_000), 500_000, 50_000)).toBe(50_000);
  });

  it('takes a percentage off, rounded down, within maxDiscount', () => {
    expect(
      computeVoucherDiscount(
        percent(10, { capAtPlatformFee: false }),
        333_333,
        33_333,
      ),
    ).toBe(33_333);
    expect(
      computeVoucherDiscount(
        percent(20, { maxDiscount: 30_000, capAtPlatformFee: false }),
        500_000,
        50_000,
      ),
    ).toBe(30_000);
  });

  it('never takes off more than half the price, even uncapped', () => {
    expect(
      computeVoucherDiscount(
        fixed(400_000, { capAtPlatformFee: false }),
        500_000,
        50_000,
      ),
    ).toBe(250_000);
    expect(
      computeVoucherDiscount(
        percent(50, { capAtPlatformFee: false }),
        99_999,
        9_999,
      ),
    ).toBe(49_999);
  });

  it('keeps to the fee after the new-lawyer discount (7%)', () => {
    expect(computeVoucherDiscount(fixed(50_000), 500_000, 35_000)).toBe(35_000);
  });

  it('gives nothing below the minimum price or on a free session', () => {
    expect(
      computeVoucherDiscount(
        fixed(50_000, { minPrice: 300_000 }),
        299_999,
        30_000,
      ),
    ).toBe(0);
    expect(computeVoucherDiscount(fixed(50_000), 0, 0)).toBe(0);
  });
});

describe('the free part of the fund', () => {
  const active = [
    { budget: 2_000_000, spentAmount: 500_000 },
    { budget: 1_000_000, spentAmount: 1_000_000 },
  ];

  it('counts what active campaigns have yet to spend as promised', () => {
    expect(committedAmount(active)).toBe(1_500_000);
    expect(freeFundAmount(5_000_000, active)).toBe(3_500_000);
  });

  it('is what the fund holds when nothing is running', () => {
    expect(freeFundAmount(5_000_000, [])).toBe(5_000_000);
  });
});

describe('findCampaignViolation', () => {
  const draft = (overrides: Partial<CampaignDraft> = {}): CampaignDraft => ({
    ...fixed(50_000),
    code: 'LEGAL50K',
    quota: 40,
    budget: 2_000_000,
    startsAt: new Date('2026-12-10T00:00:00Z'),
    endsAt: new Date('2026-12-31T00:00:00Z'),
    ...overrides,
  });

  it('accepts a sound campaign', () => {
    expect(findCampaignViolation(draft())).toBeNull();
    expect(findCampaignViolation(draft({ code: null }))).toBeNull();
    expect(
      findCampaignViolation(draft({ ...percent(50), maxDiscount: 100_000 })),
    ).toBeNull();
  });

  it('refuses more than 50% or a non-whole percentage', () => {
    expect(findCampaignViolation(draft(percent(51)))).toBe('percent');
    expect(findCampaignViolation(draft(percent(0)))).toBe('percent');
    expect(findCampaignViolation(draft(percent(12.5)))).toBe('percent');
  });

  it('refuses a tiny fixed discount, or a cap on a fixed one', () => {
    expect(findCampaignViolation(draft(fixed(999)))).toBe('fixed');
    expect(
      findCampaignViolation(draft(fixed(50_000, { maxDiscount: 10_000 }))),
    ).toBe('maxDiscount');
  });

  it('refuses a period that ends before it starts', () => {
    expect(
      findCampaignViolation(
        draft({ endsAt: new Date('2026-12-10T00:00:00Z') }),
      ),
    ).toBe('period');
  });

  it('refuses a percent above the platform fee while capped at it', () => {
    const fee = { platformFeePercent: 15 };
    expect(findCampaignViolation(draft(percent(15)), fee)).toBeNull();
    expect(findCampaignViolation(draft(percent(16)), fee)).toBe(
      'percentAboveFee',
    );
    // Uncapped: allowed, the accountant is warned when approving.
    expect(
      findCampaignViolation(
        draft(percent(30, { capAtPlatformFee: false })),
        fee,
      ),
    ).toBeNull();
    // A fixed amount depends on the price, so only the form hints at it.
    expect(findCampaignViolation(draft(fixed(500_000)), fee)).toBeNull();
  });

  it('refuses a maximum under 1.000đ on a percent discount', () => {
    expect(
      findCampaignViolation(draft({ ...percent(10), maxDiscount: 999 })),
    ).toBe('maxDiscountInvalid');
  });

  it('refuses a period already over, or a date that is not one', () => {
    expect(
      findCampaignViolation(draft(), {
        now: new Date('2026-12-31T00:00:00Z'),
      }),
    ).toBe('periodOver');
    expect(
      findCampaignViolation(draft(), {
        now: new Date('2026-12-15T00:00:00Z'),
      }),
    ).toBeNull();
    expect(findCampaignViolation(draft({ endsAt: new Date('nope') }))).toBe(
      'period',
    );
  });

  it('refuses a budget that does not fit a single voucher', () => {
    expect(findCampaignViolation(draft({ budget: 49_999 }))).toBe('budget');
  });

  it('refuses a code clients could not type back', () => {
    expect(findCampaignViolation(draft({ code: 'GIẢM50' }))).toBe('code');
    expect(findCampaignViolation(draft({ code: 'AB' }))).toBe('code');
  });
});

describe('normalizeVoucherCode', () => {
  it('reads codes in capitals and drops an empty one', () => {
    expect(normalizeVoucherCode(' legal50k ')).toBe('LEGAL50K');
    expect(normalizeVoucherCode('')).toBeNull();
    expect(normalizeVoucherCode(undefined)).toBeNull();
  });
});
