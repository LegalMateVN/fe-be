import { splitDisputeRefund } from './wallet-dispute';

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
