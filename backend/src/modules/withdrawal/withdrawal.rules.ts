// Pure rules for withdrawals (phase2-data-model.md §3.3, §6), free of
// DB/Nest dependencies so they're unit-tested directly
// (withdrawal.rules.spec.ts). The limits come from PlatformSettings, which
// admins can change.

// Asia/Ho_Chi_Minh has no DST, so a fixed offset is exact.
const VN_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;

export interface WithdrawalLimits {
  minWithdrawalAmount: number;
  dailyWithdrawalLimit: number;
}

export type WithdrawalAmountViolation = 'invalid' | 'min' | 'dailyLimit';

// The calendar day `now` falls in, in Vietnam time — the day the owner sees
// on their screen, not the server's UTC day.
export function vietnamDayRange(now: Date): { start: Date; end: Date } {
  const shifted = now.getTime() + VN_OFFSET_MS;
  const startOfDay = shifted - (((shifted % DAY_MS) + DAY_MS) % DAY_MS);
  return {
    start: new Date(startOfDay - VN_OFFSET_MS),
    end: new Date(startOfDay + DAY_MS - VN_OFFSET_MS),
  };
}

// `requestedToday` is what the owner already asked for today and hasn't had
// refunded (pending + paid); a rejected or cancelled request freed its money
// again, so it doesn't count against the limit.
export function findWithdrawalAmountViolation(
  amount: number,
  requestedToday: number,
  limits: WithdrawalLimits,
): WithdrawalAmountViolation | null {
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'invalid';
  if (amount < limits.minWithdrawalAmount) return 'min';
  if (requestedToday + amount > limits.dailyWithdrawalLimit) {
    return 'dailyLimit';
  }
  return null;
}

// What the owner may still ask for today, never negative (an admin can
// lower the limit after the day's requests were made).
export function remainingDailyAllowance(
  requestedToday: number,
  limits: WithdrawalLimits,
): number {
  return Math.max(0, limits.dailyWithdrawalLimit - requestedToday);
}

// The code a withdrawal is known by everywhere: the owner's history, the
// accountant's queue, the statement, and PayOS's referenceId. Short and
// ASCII, so every bank keeps it in the transfer note.
export function withdrawalCode(withdrawalId: number): string {
  return `LMW${withdrawalId}`;
}

// The transfer note the owner reads in their bank's SMS and statement
// (accountant-voucher.md § A4.3). PayOS documents no length limit for a
// payout's description (the 9-character one is for payment links only);
// should it refuse one anyway, the request goes back to the queue with
// PayOS's reason and no money moves.
export function payoutDescription(withdrawalId: number): string {
  return `${withdrawalCode(withdrawalId)} LEGALMATEVN`;
}
