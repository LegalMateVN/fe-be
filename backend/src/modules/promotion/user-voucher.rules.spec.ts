import { ConsultationMode } from '../consultation/enums/consultation.enums';
import {
  VoucherAppliesTo,
  VoucherCampaignStatus,
  VoucherDiscountType,
} from './enums/promotion.enums';
import { UserVoucherStatus } from './enums/user-voucher.enums';
import {
  normalizeEmails,
  unmatchedEmails,
  VoucherCheckoutCampaign,
  voucherCheckout,
  VoucherHire,
  voucherViewStatus,
} from './user-voucher.rules';

describe('user voucher rules', () => {
  const now = new Date('2026-12-11T03:00:00Z');
  const running = {
    status: VoucherCampaignStatus.ACTIVE,
    endsAt: new Date('2026-12-20T00:00:00Z'),
  };

  describe('voucherViewStatus', () => {
    it('keeps an unused voucher of a running campaign available', () => {
      expect(voucherViewStatus(UserVoucherStatus.AVAILABLE, running, now)).toBe(
        UserVoucherStatus.AVAILABLE,
      );
    });

    it('shows an unused voucher as expired once the campaign ended', () => {
      expect(
        voucherViewStatus(
          UserVoucherStatus.AVAILABLE,
          { ...running, status: VoucherCampaignStatus.ENDED },
          now,
        ),
      ).toBe(UserVoucherStatus.EXPIRED);
    });

    it('shows it as expired when the time is up before the cron ran', () => {
      expect(
        voucherViewStatus(
          UserVoucherStatus.AVAILABLE,
          { ...running, endsAt: now },
          now,
        ),
      ).toBe(UserVoucherStatus.EXPIRED);
    });

    it('never touches a used voucher', () => {
      expect(
        voucherViewStatus(
          UserVoucherStatus.USED,
          { ...running, status: VoucherCampaignStatus.ENDED },
          now,
        ),
      ).toBe(UserVoucherStatus.USED);
    });
  });

  describe('normalizeEmails', () => {
    it('trims, lower-cases and drops repeats and blanks', () => {
      expect(
        normalizeEmails([' An@Example.com', 'an@example.com', '', 'b@x.vn ']),
      ).toEqual(['an@example.com', 'b@x.vn']);
    });
  });

  describe('unmatchedEmails', () => {
    it('lists the addresses no account matched', () => {
      expect(
        unmatchedEmails(
          ['An@example.com', 'ghost@example.com', 'b@x.vn'],
          ['an@example.com', 'B@x.vn'],
        ),
      ).toEqual(['ghost@example.com']);
    });
  });

  describe('voucherCheckout', () => {
    // LEGAL50K: 50.000đ off, capped at the platform's fee.
    const campaign: VoucherCheckoutCampaign = {
      status: VoucherCampaignStatus.ACTIVE,
      appliesTo: VoucherAppliesTo.ALL,
      firstBookingOnly: false,
      startsAt: new Date('2026-12-01T00:00:00Z'),
      endsAt: new Date('2026-12-20T00:00:00Z'),
      discountType: VoucherDiscountType.FIXED,
      discountValue: 50_000,
      maxDiscount: null,
      minPrice: 0,
      capAtPlatformFee: true,
      quota: 100,
      budget: 5_000_000,
      usedCount: 10,
      spentAmount: 500_000,
    };
    const hire: VoucherHire = {
      mode: ConsultationMode.SCHEDULED,
      price: 500_000,
      platformFee: 50_000,
      hasHired: false,
      now,
    };

    it('takes the campaign discount off', () => {
      expect(voucherCheckout(campaign, hire)).toEqual({
        usable: true,
        discountAmount: 50_000,
      });
    });

    it("caps it at the platform's fee after a new lawyer's lower fee", () => {
      // 7% of 500.000đ (L1).
      expect(
        voucherCheckout(campaign, { ...hire, platformFee: 35_000 }),
      ).toEqual({ usable: true, discountAmount: 35_000 });
    });

    it('refuses an ended campaign and one whose time is up', () => {
      expect(
        voucherCheckout(
          { ...campaign, status: VoucherCampaignStatus.ENDED },
          hire,
        ),
      ).toEqual({ usable: false, reason: 'over' });
      expect(voucherCheckout({ ...campaign, endsAt: now }, hire)).toEqual({
        usable: false,
        reason: 'over',
      });
    });

    it('refuses a campaign out of uses or out of budget', () => {
      expect(voucherCheckout({ ...campaign, usedCount: 100 }, hire)).toEqual({
        usable: false,
        reason: 'over',
      });
      expect(
        voucherCheckout({ ...campaign, spentAmount: 4_960_000 }, hire),
      ).toEqual({ usable: false, reason: 'over' });
      // The last 50.000đ of the budget still pays for one.
      expect(
        voucherCheckout({ ...campaign, spentAmount: 4_950_000 }, hire),
      ).toEqual({ usable: true, discountAmount: 50_000 });
    });

    it('refuses a campaign that has not started yet', () => {
      expect(
        voucherCheckout(
          { ...campaign, startsAt: new Date('2026-12-12T00:00:00Z') },
          hire,
        ),
      ).toEqual({ usable: false, reason: 'notStarted' });
    });

    it('keeps scheduled-only and instant-only campaigns to their kind', () => {
      const instant = { ...hire, mode: ConsultationMode.INSTANT };
      expect(
        voucherCheckout(
          { ...campaign, appliesTo: VoucherAppliesTo.SCHEDULED },
          instant,
        ),
      ).toEqual({ usable: false, reason: 'mode' });
      expect(
        voucherCheckout(
          { ...campaign, appliesTo: VoucherAppliesTo.INSTANT },
          instant,
        ),
      ).toEqual({ usable: true, discountAmount: 50_000 });
      expect(
        voucherCheckout(
          { ...campaign, appliesTo: VoucherAppliesTo.INSTANT },
          hire,
        ),
      ).toEqual({ usable: false, reason: 'mode' });
    });

    it('refuses a first-booking-only voucher to a client who hired', () => {
      expect(
        voucherCheckout(
          { ...campaign, firstBookingOnly: true },
          { ...hire, hasHired: true },
        ),
      ).toEqual({ usable: false, reason: 'firstBookingOnly' });
    });

    it('refuses it below the minimum price', () => {
      expect(voucherCheckout({ ...campaign, minPrice: 600_000 }, hire)).toEqual(
        { usable: false, reason: 'minPrice' },
      );
    });
  });
});
