import {
  splitDisputeRefund,
  splitVoucherDisputeRefund,
} from './wallet-dispute';

describe('splitDisputeRefund', () => {
  it('takes the refund back 90/10 and leaves the lawyer the rest', () => {
    expect(splitDisputeRefund(200_000, 450_000, 50_000)).toEqual({
      fromLawyer: 180_000,
      fromPlatform: 20_000,
      settled: 270_000,
    });
  });

  it('takes everything back on a full refund', () => {
    expect(splitDisputeRefund(500_000, 450_000, 50_000)).toEqual({
      fromLawyer: 450_000,
      fromPlatform: 50_000,
      settled: 0,
    });
  });

  it('rounds the lawyer part to whole VND and keeps the sum exact', () => {
    for (const [amount, earning, fee] of [
      [1, 450_000, 50_000],
      [333_333, 291_667, 41_666],
      [999_999_999, 900_000_000, 100_000_000],
    ]) {
      const split = splitDisputeRefund(amount, earning, fee);
      expect(Number.isInteger(split.fromLawyer)).toBe(true);
      expect(split.fromLawyer + split.fromPlatform).toBe(amount);
      expect(split.fromLawyer + split.settled).toBe(earning);
      expect(split.fromPlatform).toBeLessThanOrEqual(fee);
    }
  });

  it('works without a fee', () => {
    expect(splitDisputeRefund(100_000, 300_000, 0)).toEqual({
      fromLawyer: 100_000,
      fromPlatform: 0,
      settled: 200_000,
    });
  });
});

// accountant-voucher.md § B5: service 500.000đ, fee 50.000đ, voucher
// 50.000đ, so the client paid 450.000đ.
describe('splitVoucherDisputeRefund', () => {
  it('gives the client everything they paid and the fund its subsidy', () => {
    expect(
      splitVoucherDisputeRefund(450_000, 450_000, 50_000, 450_000, 50_000),
    ).toEqual({
      fromLawyer: 450_000,
      fromPlatform: 50_000,
      settled: 0,
      toClient: 450_000,
      toPromotion: 50_000,
      clientFromLawyer: 405_000,
      clientFromPlatform: 45_000,
      promotionFromLawyer: 45_000,
      promotionFromPlatform: 5_000,
    });
  });

  it('gives the fund back its share of a partial refund', () => {
    // r = 90.000 / 450.000 = 0.2 → the fund gets 10.000; 100.000 comes back
    // 90/10 from the lawyer and the platform.
    const split = splitVoucherDisputeRefund(
      90_000,
      450_000,
      50_000,
      450_000,
      50_000,
    );
    expect(split.toClient).toBe(90_000);
    expect(split.toPromotion).toBe(10_000);
    expect(split.fromLawyer).toBe(90_000);
    expect(split.fromPlatform).toBe(10_000);
    expect(split.settled).toBe(360_000);
  });

  it('is the plain split when there is no voucher', () => {
    const plain = splitDisputeRefund(200_000, 450_000, 50_000);
    const split = splitVoucherDisputeRefund(
      200_000,
      500_000,
      0,
      450_000,
      50_000,
    );
    expect(split).toMatchObject({ ...plain, toPromotion: 0 });
    expect(split.clientFromLawyer).toBe(plain.fromLawyer);
    expect(split.clientFromPlatform).toBe(plain.fromPlatform);
  });

  it('adds up to the whole VND for awkward numbers', () => {
    for (const [amount, paid, discount, earning, fee] of [
      [1, 333_334, 33_333, 333_334, 33_333],
      [123_457, 333_334, 33_333, 336_700, 29_967],
      [77_777, 98_765, 12_345, 99_999, 11_111],
    ]) {
      const s = splitVoucherDisputeRefund(amount, paid, discount, earning, fee);
      expect(s.clientFromLawyer + s.clientFromPlatform).toBe(amount);
      expect(s.promotionFromLawyer + s.promotionFromPlatform).toBe(
        s.toPromotion,
      );
      expect(s.clientFromLawyer + s.promotionFromLawyer).toBe(s.fromLawyer);
      expect(s.clientFromPlatform + s.promotionFromPlatform).toBe(
        s.fromPlatform,
      );
      for (const part of [
        s.clientFromLawyer,
        s.clientFromPlatform,
        s.promotionFromLawyer,
        s.promotionFromPlatform,
        s.settled,
      ]) {
        expect(part).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
