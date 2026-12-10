import { VoucherCampaignStatus } from './enums/promotion.enums';
import { UserVoucherStatus } from './enums/user-voucher.enums';
import {
  normalizeEmails,
  unmatchedEmails,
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
});
