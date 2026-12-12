import {
  activeNewLawyerFee,
  FeePromotionOffer,
  hireFee,
  newLawyerFeeAtApproval,
  usableFeePromotions,
} from './lawyer-fee.rules';

const NOW = new Date('2026-12-10T07:00:00Z');
const HOUR = 60 * 60 * 1000;
const settings = {
  platformFeePercent: 10,
  newLawyerFeePercent: 7,
  newLawyerPromoHours: 72,
};

describe('newLawyerFeeAtApproval', () => {
  it('gives the promotional percent until promoHours from now', () => {
    expect(newLawyerFeeAtApproval(settings, NOW)).toEqual({
      newLawyerFeePercent: 7,
      newLawyerFeeEndsAt: new Date(NOW.getTime() + 72 * HOUR),
      endingNoticeNeeded: true,
    });
  });

  it('gives nothing while the promotion is off or would not lower the fee', () => {
    expect(
      newLawyerFeeAtApproval({ ...settings, newLawyerPromoHours: 0 }, NOW),
    ).toBeNull();
    expect(
      newLawyerFeeAtApproval({ ...settings, newLawyerFeePercent: 10 }, NOW),
    ).toBeNull();
    expect(
      newLawyerFeeAtApproval({ ...settings, newLawyerFeePercent: 12 }, NOW),
    ).toBeNull();
  });

  it('skips the 24-hours-left notice for a promotion of a day or less', () => {
    expect(
      newLawyerFeeAtApproval({ ...settings, newLawyerPromoHours: 24 }, NOW)
        ?.endingNoticeNeeded,
    ).toBe(false);
    expect(
      newLawyerFeeAtApproval({ ...settings, newLawyerPromoHours: 25 }, NOW)
        ?.endingNoticeNeeded,
    ).toBe(true);
  });
});

describe('activeNewLawyerFee / hireFee', () => {
  const endsAt = new Date(NOW.getTime() + HOUR);
  const promoted = { newLawyerFeePercent: 7, newLawyerFeeEndsAt: endsAt };

  it('charges the promotional percent before the end', () => {
    expect(activeNewLawyerFee(promoted, 10, NOW)).toEqual({
      percent: 7,
      standardPercent: 10,
      endsAt,
    });
    expect(hireFee(promoted, 10, NOW)).toEqual({
      platformFeePercent: 7,
      standardFeePercent: 10,
      feePromotionId: null,
    });
  });

  it('charges the standard fee from the end on', () => {
    expect(activeNewLawyerFee(promoted, 10, endsAt)).toBeNull();
    expect(hireFee(promoted, 10, endsAt)).toEqual({
      platformFeePercent: 10,
      standardFeePercent: 10,
      feePromotionId: null,
    });
  });

  it('charges the standard fee to a lawyer without a promotion', () => {
    const none = { newLawyerFeePercent: null, newLawyerFeeEndsAt: null };
    expect(hireFee(none, 10, NOW)).toEqual({
      platformFeePercent: 10,
      standardFeePercent: 10,
      feePromotionId: null,
    });
  });

  it('never charges more than the standard fee', () => {
    expect(activeNewLawyerFee(promoted, 5, NOW)).toBeNull();
    expect(hireFee(promoted, 5, NOW).platformFeePercent).toBe(5);
  });
});

describe('fee programmes (L2)', () => {
  const DAY = 24 * HOUR;
  const none = { newLawyerFeePercent: null, newLawyerFeeEndsAt: null };
  const promoted = {
    newLawyerFeePercent: 7,
    newLawyerFeeEndsAt: new Date(NOW.getTime() + DAY),
  };
  const offer = (
    id: number,
    percent: number,
    extra: Partial<FeePromotionOffer> = {},
  ): FeePromotionOffer => ({
    id,
    name: `Programme ${id}`,
    percent,
    endsAt: new Date(NOW.getTime() + 10 * DAY),
    maxConsultations: null,
    remaining: null,
    ...extra,
  });

  it('charges a programme fee and says which', () => {
    expect(hireFee(none, 10, NOW, [offer(3, 5)])).toEqual({
      platformFeePercent: 5,
      standardFeePercent: 10,
      feePromotionId: 3,
    });
  });

  it('takes the lowest fee, never a sum', () => {
    expect(
      hireFee(promoted, 10, NOW, [offer(3, 8), offer(4, 6), offer(5, 9)]),
    ).toMatchObject({ platformFeePercent: 6, feePromotionId: 4 });
    // Above the new-lawyer fee: the new-lawyer fee stays.
    expect(hireFee(promoted, 10, NOW, [offer(3, 8)])).toMatchObject({
      platformFeePercent: 7,
      feePromotionId: null,
    });
  });

  it('keeps the new-lawyer fee on a tie, so no limit is spent', () => {
    expect(
      hireFee(promoted, 10, NOW, [
        offer(3, 7, { maxConsultations: 2, remaining: 2 }),
      ]),
    ).toMatchObject({ platformFeePercent: 7, feePromotionId: null });
  });

  it('skips a programme whose limit is used up', () => {
    const offers = [
      offer(3, 4, { maxConsultations: 2, remaining: 0 }),
      offer(4, 6, { maxConsultations: 5, remaining: 1 }),
    ];
    expect(hireFee(none, 10, NOW, offers)).toMatchObject({
      platformFeePercent: 6,
      feePromotionId: 4,
    });
  });

  it('skips one that ended or no longer lowers the fee', () => {
    const offers = [offer(3, 5, { endsAt: NOW }), offer(4, 5)];
    expect(usableFeePromotions(offers, 10, NOW).map((o) => o.id)).toEqual([4]);
    // The admin lowered the standard fee to 5%.
    expect(hireFee(none, 5, NOW, offers)).toEqual({
      platformFeePercent: 5,
      standardFeePercent: 5,
      feePromotionId: null,
    });
  });

  it('orders equal fees by the one ending soonest', () => {
    const offers = [
      offer(3, 5),
      offer(4, 5, { endsAt: new Date(NOW.getTime() + DAY) }),
    ];
    expect(usableFeePromotions(offers, 10, NOW).map((o) => o.id)).toEqual([
      4, 3,
    ]);
  });
});
