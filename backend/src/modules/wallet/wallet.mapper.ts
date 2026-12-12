import { User } from '../user/entities/user.entity';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { Wallet } from './entities/wallet.entity';

export interface WalletSummary {
  balance: number;
  pendingBalance: number;
}

// What the owner (or an admin) sees of a ledger row; the group, key and
// wallet ids stay internal.
export type WalletTransactionResponse = Pick<
  WalletTransaction,
  | 'id'
  | 'type'
  | 'direction'
  | 'bucket'
  | 'amount'
  | 'balanceAfter'
  | 'refType'
  | 'refId'
  | 'note'
  | 'createdAt'
>;

export function toWalletSummary(wallet: Wallet | null): WalletSummary {
  return {
    balance: wallet?.balance ?? 0,
    pendingBalance: wallet?.pendingBalance ?? 0,
  };
}

export function toWalletTransactionResponse(
  transaction: WalletTransaction,
): WalletTransactionResponse {
  return {
    id: transaction.id,
    type: transaction.type,
    direction: transaction.direction,
    bucket: transaction.bucket,
    amount: transaction.amount,
    balanceAfter: transaction.balanceAfter,
    refType: transaction.refType,
    refId: transaction.refId,
    note: transaction.note,
    createdAt: transaction.createdAt,
  };
}

// A client or lawyer the accountant can pick to adjust a wallet.
export type WalletOwnerResponse = Pick<User, 'id' | 'name' | 'email' | 'role'>;
