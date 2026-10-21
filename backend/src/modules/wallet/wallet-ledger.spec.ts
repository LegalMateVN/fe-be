import { BalanceBucket, TransactionDirection } from './enums/wallet.enums';
import {
  applyLegs,
  InsufficientBalanceError,
  isValidAmount,
  lockOrder,
  transferLegs,
  WalletBalances,
} from './wallet-ledger';

const { AVAILABLE, PENDING } = BalanceBucket;

function wallets(
  entries: Record<number, WalletBalances>,
): Map<number, WalletBalances> {
  return new Map(
    Object.entries(entries).map(([id, b]) => [Number(id), { ...b }]),
  );
}

function total(balances: Map<number, WalletBalances>): number {
  return [...balances.values()].reduce(
    (sum, w) => sum + w.balance + w.pendingBalance,
    0,
  );
}

describe('isValidAmount', () => {
  it('accepts whole positive VND', () => {
    expect(isValidAmount(1)).toBe(true);
    expect(isValidAmount(500_000)).toBe(true);
  });

  it.each([0, -1, 1.5, Number.NaN, 2 ** 53])('rejects %p', (amount) => {
    expect(isValidAmount(amount)).toBe(false);
  });
});

describe('lockOrder', () => {
  it('sorts ascending and drops duplicates', () => {
    expect(lockOrder([7, 2, 7, 5])).toEqual([2, 5, 7]);
  });
});

describe('applyLegs', () => {
  it('records the bucket balance before and after each leg', () => {
    const balances = wallets({
      1: { balance: 1_000_000, pendingBalance: 0 },
      2: { balance: 0, pendingBalance: 0 },
    });
    const posted = applyLegs(
      balances,
      transferLegs(
        { walletId: 1, bucket: AVAILABLE },
        { walletId: 2, bucket: AVAILABLE },
        500_000,
      ),
    );
    expect(posted).toEqual([
      expect.objectContaining({
        walletId: 1,
        direction: TransactionDirection.DEBIT,
        balanceBefore: 1_000_000,
        balanceAfter: 500_000,
      }),
      expect.objectContaining({
        walletId: 2,
        direction: TransactionDirection.CREDIT,
        balanceBefore: 0,
        balanceAfter: 500_000,
      }),
    ]);
    expect(balances.get(1)?.balance).toBe(500_000);
    expect(balances.get(2)?.balance).toBe(500_000);
  });

  it('keeps the total unchanged across a transfer', () => {
    const balances = wallets({
      1: { balance: 300_000, pendingBalance: 0 },
      2: { balance: 0, pendingBalance: 0 },
      3: { balance: 0, pendingBalance: 0 },
    });
    const before = total(balances);
    applyLegs(balances, [
      ...transferLegs(
        { walletId: 1, bucket: AVAILABLE },
        { walletId: 2, bucket: PENDING },
        270_000,
      ),
      ...transferLegs(
        { walletId: 1, bucket: AVAILABLE },
        { walletId: 3, bucket: AVAILABLE },
        30_000,
      ),
    ]);
    expect(total(balances)).toBe(before);
    expect(balances.get(2)).toEqual({ balance: 0, pendingBalance: 270_000 });
  });

  it('moves money between the buckets of one wallet', () => {
    const balances = wallets({ 4: { balance: 0, pendingBalance: 450_000 } });
    applyLegs(
      balances,
      transferLegs(
        { walletId: 4, bucket: PENDING },
        { walletId: 4, bucket: AVAILABLE },
        450_000,
      ),
    );
    expect(balances.get(4)).toEqual({ balance: 450_000, pendingBalance: 0 });
  });

  it('refuses a debit below zero and names the wallet', () => {
    const balances = wallets({
      1: { balance: 100, pendingBalance: 0 },
      2: { balance: 0, pendingBalance: 0 },
    });
    expect(() =>
      applyLegs(
        balances,
        transferLegs(
          { walletId: 1, bucket: AVAILABLE },
          { walletId: 2, bucket: AVAILABLE },
          101,
        ),
      ),
    ).toThrow(new InsufficientBalanceError(1));
  });

  it('does not let one bucket pay for the other', () => {
    const balances = wallets({ 1: { balance: 0, pendingBalance: 500 } });
    expect(() =>
      applyLegs(balances, [
        {
          walletId: 1,
          bucket: AVAILABLE,
          direction: TransactionDirection.DEBIT,
          amount: 1,
        },
      ]),
    ).toThrow(InsufficientBalanceError);
  });

  it('rejects an invalid amount', () => {
    const balances = wallets({ 1: { balance: 100, pendingBalance: 0 } });
    expect(() =>
      applyLegs(balances, [
        {
          walletId: 1,
          bucket: AVAILABLE,
          direction: TransactionDirection.CREDIT,
          amount: 0,
        },
      ]),
    ).toThrow(RangeError);
  });
});
