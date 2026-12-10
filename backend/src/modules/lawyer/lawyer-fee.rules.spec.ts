import {
  activeNewLawyerFee,
  hireFee,
  newLawyerFeeAtApproval,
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
    });
  });

  it('charges the standard fee from the end on', () => {
    expect(activeNewLawyerFee(promoted, 10, endsAt)).toBeNull();
    expect(hireFee(promoted, 10, endsAt)).toEqual({
      platformFeePercent: 10,
      standardFeePercent: 10,
    });
  });

  it('charges the standard fee to a lawyer without a promotion', () => {
    const none = { newLawyerFeePercent: null, newLawyerFeeEndsAt: null };
    expect(hireFee(none, 10, NOW)).toEqual({
      platformFeePercent: 10,
      standardFeePercent: 10,
    });
  });

  it('never charges more than the standard fee', () => {
    expect(activeNewLawyerFee(promoted, 5, NOW)).toBeNull();
    expect(hireFee(promoted, 5, NOW).platformFeePercent).toBe(5);
  });
});
