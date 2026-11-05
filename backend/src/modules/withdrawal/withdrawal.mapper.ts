import { BankAccount } from './entities/bank-account.entity';
import {
  BankSnapshot,
  WithdrawalRequest,
} from './entities/withdrawal-request.entity';
import { WithdrawalStatus } from './enums/withdrawal.enums';
import { bankBin } from './gateways/bank-bin';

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
