import { BankAccount } from './entities/bank-account.entity';
import { PayoutBatch } from './entities/payout-batch.entity';
import {
  BankSnapshot,
  WithdrawalRequest,
} from './entities/withdrawal-request.entity';
import {
  PayoutBatchStatus,
  PayoutMethod,
  WithdrawalStatus,
} from './enums/withdrawal.enums';
import { bankBin } from './gateways/bank-bin';
import { PayoutSkipReason } from './payout-batch.rules';
import { payoutDescription, withdrawalCode } from './withdrawal.rules';

export interface BankAccountResponse {
  id: number;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  isDefault: boolean;
  createdAt: Date;
}

export interface WithdrawalResponse {
  id: number;
  // LMW<id>: the same code is in the bank transfer note, so the owner can
  // match their SMS to the request (accountant-voucher.md § A4.3).
  code: string;
  amount: number;
  feeAmount: number;
  bankSnapshot: BankSnapshot;
  status: WithdrawalStatus;
  // Only once it is paid; what to look for on the bank statement.
  payoutReference: string | null;
  adminNote: string | null;
  processedAt: Date | null;
  createdAt: Date;
}

// What the owner may still withdraw, so the form can say so before they
// type an amount that would be refused.
export interface WithdrawalOptions {
  minAmount: number;
  dailyLimit: number;
  remainingToday: number;
  availableBalance: number;
}

// The queue row an admin works from: the request, who asked for it, and
// how the automatic payout went (§3.3, "Chi hộ tự động").
export interface AdminWithdrawalResponse extends WithdrawalResponse {
  userId: number;
  userName: string;
  userEmail: string;
  payoutId: string | null;
  payoutState: string | null;
  payoutError: string | null;
  // Whether this one could be sent to PayOS at all: its bank has a BIN.
  payoutSupported: boolean;
  // How the latest payout attempt went out, and in which batch (§ A4.5).
  payoutMethod: PayoutMethod | null;
  payoutBatchId: number | null;
  // Needs the `payoutBatch` relation loaded; null without it.
  payoutBatchCode: string | null;
  // LMW<id> LEGALMATEVN, what the transfer note says (§ A4.3).
  transferNote: string;
}

export interface PayoutBatchResponse {
  id: number;
  code: string;
  method: PayoutMethod;
  status: PayoutBatchStatus;
  // What was put in the batch when it was made.
  itemCount: number;
  totalAmount: number;
  // What the batch pays out now: its lines paid or on their way
  // (countsTowardsBatch). A line that failed and went back to the queue
  // drops out of these, as it drops out of the statement's total.
  payoutCount: number;
  payoutAmount: number;
  bankReference: string | null;
  createdById: number;
  createdByName: string;
  confirmedById: number | null;
  confirmedAt: Date | null;
  createdAt: Date;
}

export interface PayoutBatchDetailResponse extends PayoutBatchResponse {
  // The requests whose latest payout attempt was in this batch.
  items: AdminWithdrawalResponse[];
  // A VietQR code (SVG) for each line of an open manual batch still
  // waiting for its transfer, when its bank has a BIN (§ A4.2).
  qrCodes: PayoutQrCode[];
}

export interface PayoutQrCode {
  withdrawalId: number;
  svg: string;
}

// What "pay them by hand as one batch" made, and what it left out.
export interface ManualBatchResult {
  batch: PayoutBatchResponse;
  skipped: PayoutSkipped[];
}

// What "pay them all through PayOS" would do, shown before it is done.
export interface PayoutBatchPreview {
  eligible: AdminWithdrawalResponse[];
  skipped: PayoutSkipped[];
  totalAmount: number;
  // What the PayOS payout wallet holds, or null when PayOS would not say.
  payosBalance: number | null;
  balanceEnough: boolean;
}

export interface PayoutSkipped {
  id: number;
  code: string;
  reason: PayoutSkipReason;
  // Null when the id matched no request.
  request: AdminWithdrawalResponse | null;
}

// How each request of a batch came out of its PayOS call: paid already,
// out at PayOS (the reconcile pass follows it), refused by PayOS with its
// reason, or not sent at all because it stopped waiting in between.
export type PayoutResultOutcome = 'paid' | 'processing' | 'refused' | 'skipped';

export interface PayoutBatchResult {
  // Null when nothing could be sent after all.
  batch: PayoutBatchResponse | null;
  results: {
    id: number;
    code: string;
    outcome: PayoutResultOutcome;
    reason: string | null;
    request: AdminWithdrawalResponse | null;
  }[];
}

export function toBankAccountResponse(
  account: BankAccount,
): BankAccountResponse {
  return {
    id: account.id,
    bankCode: account.bankCode,
    bankName: account.bankName,
    accountNumber: account.accountNumber,
    accountHolderName: account.accountHolderName,
    isDefault: account.isDefault,
    createdAt: account.createdAt,
  };
}

export function toWithdrawalResponse(
  request: WithdrawalRequest,
): WithdrawalResponse {
  return {
    id: request.id,
    code: withdrawalCode(request.id),
    amount: request.amount,
    feeAmount: request.feeAmount,
    bankSnapshot: request.bankSnapshot,
    status: request.status,
    payoutReference: request.payoutReference,
    adminNote: request.adminNote,
    processedAt: request.processedAt,
    createdAt: request.createdAt,
  };
}

// Needs the request loaded with its `user` relation.
export function toAdminWithdrawalResponse(
  request: WithdrawalRequest,
): AdminWithdrawalResponse {
  return {
    ...toWithdrawalResponse(request),
    userId: request.userId,
    userName: request.user?.name ?? '',
    userEmail: request.user?.email ?? '',
    payoutId: request.payoutId,
    payoutState: request.payoutState,
    payoutError: request.payoutError,
    payoutSupported: bankBin(request.bankSnapshot.bankCode) !== null,
    payoutMethod: request.payoutMethod,
    payoutBatchId: request.payoutBatchId,
    payoutBatchCode: request.payoutBatch?.code ?? null,
    transferNote: payoutDescription(request.id),
  };
}

// What a batch pays out now (PayoutBatchResponse.payoutCount / Amount).
export interface PayoutTotals {
  count: number;
  amount: number;
}

// Needs the batch loaded with its `createdBy` relation for the name.
export function toPayoutBatchResponse(
  batch: PayoutBatch,
  totals: PayoutTotals,
): PayoutBatchResponse {
  return {
    id: batch.id,
    code: batch.code,
    method: batch.method,
    status: batch.status,
    itemCount: batch.itemCount,
    totalAmount: batch.totalAmount,
    payoutCount: totals.count,
    payoutAmount: totals.amount,
    bankReference: batch.bankReference,
    createdById: batch.createdById,
    createdByName: batch.createdBy?.name ?? '',
    confirmedById: batch.confirmedById,
    confirmedAt: batch.confirmedAt,
    createdAt: batch.createdAt,
  };
}

export function toBankSnapshot(account: BankAccount): BankSnapshot {
  return {
    bankCode: account.bankCode,
    bankName: account.bankName,
    accountNumber: account.accountNumber,
    accountHolderName: account.accountHolderName,
  };
}
