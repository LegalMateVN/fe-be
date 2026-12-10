import { isAwaitingOutcome } from '../consultation/consultation-lifecycle.rules';
import { Consultation } from '../consultation/entities/consultation.entity';
import { ConsultationStatus } from '../consultation/enums/consultation.enums';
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
  // Money held in ESCROW for a consultation whose time is up and whose
  // outcome the lawyer hasn't sent (§4 "Kết thúc"). Nothing moves it on its
  // own — the cron only reminds them — so it sits there until an admin
  // looks, which is what these two are for.
  overdueConsultationCount: number;
  overdueConsultationAmount: number;
  // §6's invariant: every wallet's money came in through a top-up, an
  // adjustment or money put into the promotion fund from outside, and
  // leaves only as a payout or a deletion refund. False
  // means the ledger and the balances have drifted apart — a bug worth
  // knowing about, so the screen says so instead of hiding it.
  walletsTotal: number;
  expectedTotal: number;
  balanced: boolean;
}

// A consultation whose price is still held, with both sides named.
// `overdueSince` is set once the time is up and the outcome is still
// missing: that is the row an admin has to do something about.
export interface HeldConsultation {
  slug: string;
  serviceName: string;
  clientName: string;
  lawyerName: string;
  startAt: Date;
  endAt: Date;
  status: ConsultationStatus;
  price: number;
  overdueSince: Date | null;
}

export function toHeldConsultation(
  consultation: Consultation,
  now: Date,
): HeldConsultation {
  const overdue = isAwaitingOutcome(consultation, now);
  return {
    slug: consultation.slug,
    serviceName: consultation.serviceName,
    clientName: consultation.user.name,
    lawyerName: consultation.lawyerProfile.user.name,
    startAt: consultation.startAt,
    endAt: consultation.endAt,
    status: consultation.status,
    price: consultation.price,
    overdueSince: overdue ? consultation.endAt : null,
  };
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
