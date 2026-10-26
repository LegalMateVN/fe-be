import { BankAccount } from './entities/bank-account.entity';
import {
  BankSnapshot,
  WithdrawalRequest,
} from './entities/withdrawal-request.entity';
import { WithdrawalStatus } from './enums/withdrawal.enums';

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

// The queue row an admin works from: the request plus who asked for it.
export interface AdminWithdrawalResponse extends WithdrawalResponse {
  userId: number;
  userName: string;
  userEmail: string;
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
