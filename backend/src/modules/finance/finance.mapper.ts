import { WalletTransaction } from '../wallet/entities/wallet-transaction.entity';
import {
  BalanceBucket,
  TransactionDirection,
  WalletTransactionType,
} from '../wallet/enums/wallet.enums';

// What the money looks like across the whole platform right now
// (phase2-data-model.md §6). Amounts are VND.
export interface FinanceSummary {
  // Where the money sits.
  escrowBalance: number;
  platformRevenue: number;
  ownerBalance: number;
  ownerPendingBalance: number;
  // What has flowed in and out since the beginning.
  totalTopup: number;
  totalWithdrawalPayout: number;
  totalAccountDeletionRefund: number;
  netAdjustment: number;
  totalPlatformFee: number;
  // What is waiting for someone.
  pendingWithdrawalCount: number;
  pendingWithdrawalAmount: number;
  // §6's invariant: every wallet's money came in through a top-up or an
  // adjustment and leaves only as a payout or a deletion refund. False
  // means the ledger and the balances have drifted apart — a bug worth
  // knowing about, so the screen says so instead of hiding it.
  walletsTotal: number;
  expectedTotal: number;
  balanced: boolean;
}

// One ledger row with the wallet it belongs to named, so the admin sees
// whose money moved.
export interface FinanceTransaction {
  id: number;
  type: WalletTransactionType;
  direction: TransactionDirection;
  bucket: BalanceBucket;
  amount: number;
  balanceAfter: number;
  refType: string | null;
  refId: number | null;
  note: string | null;
  createdAt: Date;
  // One of the two: a system wallet's code, or the owner behind it.
  walletCode: string | null;
  ownerId: number | null;
  ownerName: string | null;
  ownerEmail: string | null;
}

export function toFinanceTransaction(
  transaction: WalletTransaction,
): FinanceTransaction {
  const owner = transaction.wallet?.user ?? null;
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
    walletCode: transaction.wallet?.code ?? null,
    ownerId: owner?.id ?? null,
    ownerName: owner?.name ?? null,
    ownerEmail: owner?.email ?? null,
  };
}
