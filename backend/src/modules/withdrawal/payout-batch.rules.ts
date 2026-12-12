// Pure rules for paying several withdrawals at once (accountant-voucher.md
// § A4), free of DB/Nest dependencies so they're unit-tested directly
// (payout-batch.rules.spec.ts).
import { WithdrawalStatus } from './enums/withdrawal.enums';

// At most this many requests in one "pay them all through PayOS". They are
// sent one after another, each its own PayOS call, so this also bounds how
// long the accountant's request takes.
export const MAX_PAYOUT_BATCH_SIZE = 30;

// Asia/Ho_Chi_Minh has no DST, so a fixed offset is exact.
const VN_OFFSET_MS = 7 * 3_600_000;

// Why a selected request is left out of a PayOS batch.
export type PayoutSkipReason = 'notFound' | 'notPending' | 'bankUnsupported';

export interface PayoutCandidate {
  id: number;
  status: WithdrawalStatus;
  amount: number;
  feeAmount: number;
  // Whether PayOS can pay this bank at all (it has a BIN).
  bankSupported: boolean;
}

export interface PayoutSelection<T extends PayoutCandidate> {
  eligible: T[];
  skipped: { id: number; reason: PayoutSkipReason; request: T | null }[];
  // What the eligible ones take out of the PayOS wallet.
  totalAmount: number;
}

// Splits what the accountant ticked into what PayOS can be sent now and
// what is left out (and why), keeping the order they were ticked in. The
// list on screen may be stale: another tab may have paid or refused one
// since, which is why "no longer waiting" is a reason and not an error.
export function selectForPayout<T extends PayoutCandidate>(
  ids: number[],
  requests: T[],
): PayoutSelection<T> {
  const byId = new Map(requests.map((request) => [request.id, request]));
  const selection: PayoutSelection<T> = {
    eligible: [],
    skipped: [],
    totalAmount: 0,
  };
  for (const id of new Set(ids)) {
    const request = byId.get(id) ?? null;
    const reason: PayoutSkipReason | null = !request
      ? 'notFound'
      : request.status !== WithdrawalStatus.PENDING
        ? 'notPending'
        : !request.bankSupported
          ? 'bankUnsupported'
          : null;
    if (reason) {
      selection.skipped.push({ id, reason, request });
      continue;
    }
    selection.eligible.push(request!);
    selection.totalAmount += request!.amount + request!.feeAmount;
  }
  return selection;
}

// Whether a line of a batch counts in what the batch pays out: paid, or
// on its way (out at PayOS, or waiting for the accountant's transfer). A
// line that failed and went back to the queue, or was refused or
// cancelled since, is still listed with its status but not added up.
export function countsTowardsBatch(status: WithdrawalStatus): boolean {
  return (
    status === WithdrawalStatus.PAID || status === WithdrawalStatus.PROCESSING
  );
}

// LMB<yyMMdd>-<nn>: the day the batch was made, in Vietnam time, and its
// place among that day's batches (from 1, at least two digits).
export function payoutBatchCode(createdAt: Date, sequence: number): string {
  const day = new Date(createdAt.getTime() + VN_OFFSET_MS)
    .toISOString()
    .slice(2, 10)
    .replaceAll('-', '');
  return `LMB${day}-${String(sequence).padStart(2, '0')}`;
}

// The prefix every batch code of that Vietnam day starts with, to find the
// next sequence number.
export function payoutBatchCodePrefix(createdAt: Date): string {
  return payoutBatchCode(createdAt, 0).slice(0, -2);
}

// The statement the admin signs is printed and filed, so the account
// number is shown with its middle hidden: enough to tell two accounts
// apart, not enough to reuse it.
export function maskAccountNumber(accountNumber: string): string {
  const digits = accountNumber.trim();
  if (digits.length <= 4) return digits;
  const keep = digits.length > 8 ? 3 : 2;
  return `${digits.slice(0, keep)}${'*'.repeat(digits.length - keep * 2)}${digits.slice(-keep)}`;
}
