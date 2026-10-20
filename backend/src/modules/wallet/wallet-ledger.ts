import { BalanceBucket, TransactionDirection } from './enums/wallet.enums';

// The pure part of a money movement, kept apart from the database so the
// arithmetic and its invariants are unit-tested on their own (see
// wallet-ledger.spec.ts). WalletService locks the wallets, runs applyLegs on
// their balances and writes the result.

export interface LedgerLeg {
  walletId: number;
  direction: TransactionDirection;
  bucket: BalanceBucket;
  amount: number;
}

export interface WalletBalances {
  balance: number;
  pendingBalance: number;
}

export interface PostedLeg extends LedgerLeg {
  balanceBefore: number;
  balanceAfter: number;
}

export class InsufficientBalanceError extends Error {
  constructor(readonly walletId: number) {
    super(`Wallet ${walletId} has insufficient balance`);
  }
}

// VND amounts are whole, positive and well inside the safe integer range.
export function isValidAmount(amount: number): boolean {
  return Number.isSafeInteger(amount) && amount > 0;
}

// Wallets are locked in ascending id order whatever the operation, so two
// transfers touching the same wallets can't deadlock.
export function lockOrder(walletIds: number[]): number[] {
  return [...new Set(walletIds)].sort((a, b) => a - b);
}

// Applies the legs in order to `balances` (mutated) and returns each leg with
// its bucket balance before/after. Throws InsufficientBalanceError when a
// debit would take a bucket below zero — before anything is written, since
// the caller only persists after this returns.
export function applyLegs(
  balances: Map<number, WalletBalances>,
  legs: LedgerLeg[],
): PostedLeg[] {
  return legs.map((leg) => {
    if (!isValidAmount(leg.amount)) {
      throw new RangeError(`Invalid amount ${leg.amount}`);
    }
    const wallet = balances.get(leg.walletId);
    if (!wallet) {
      throw new RangeError(`Wallet ${leg.walletId} is not loaded`);
    }
    const field =
      leg.bucket === BalanceBucket.AVAILABLE ? 'balance' : 'pendingBalance';
    const balanceBefore = wallet[field];
    const balanceAfter =
      leg.direction === TransactionDirection.CREDIT
        ? balanceBefore + leg.amount
        : balanceBefore - leg.amount;
    if (balanceAfter < 0) {
      throw new InsufficientBalanceError(leg.walletId);
    }
    wallet[field] = balanceAfter;
    return { ...leg, balanceBefore, balanceAfter };
  });
}

// A transfer between two buckets (possibly of the same wallet): one debit,
// one credit of the same amount.
export function transferLegs(
  from: { walletId: number; bucket: BalanceBucket },
  to: { walletId: number; bucket: BalanceBucket },
  amount: number,
): LedgerLeg[] {
  return [
    { ...from, direction: TransactionDirection.DEBIT, amount },
    { ...to, direction: TransactionDirection.CREDIT, amount },
  ];
}
