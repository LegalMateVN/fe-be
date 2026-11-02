import { WithdrawalStatus } from '../enums/withdrawal.enums';

// Injected by token so a test can script the provider's answers, the same
// way the top-up gateways are wired.
export const PAYOUT_GATEWAY = Symbol('PAYOUT_GATEWAY');

// What WithdrawalService needs from a payout provider, kept as an
// interface for the same reason PaymentGateway is one: the wallet side
// never changes when a provider is added or swapped, and the tests script
// it (phase2-data-model.md §3.3, "Chi hộ tự động").
export interface PayoutGateway {
  // False when the payout channel's keys are missing; the admin screen
  // then only offers recording a transfer made by hand.
  isConfigured(): boolean;

  // Money available to pay out, or null when the provider cannot say.
  availableBalance(): Promise<number | null>;

  // Sends the order. Throws PayoutUnsentError when it is certain nothing
  // was sent, and PayoutUnknownError when it cannot be sure — the caller
  // treats those two very differently.
  send(request: PayoutRequest): Promise<PayoutState>;

  // The provider's own record, by its id or (when sending never got far
  // enough to return one) by our reference. Null means it has no such
  // payout, which only ever happens for a reference it never received.
  query(payout: {
    payoutId: string | null;
    referenceId: string;
  }): Promise<PayoutState | null>;
}

export interface PayoutRequest {
  // Ours: "LMW<withdrawal id>", what a payout is looked up by.
  referenceId: string;
  // Fixed per withdrawal, so a retry can never pay twice.
  idempotencyKey: string;
  amount: number;
  description: string;
  bankBin: string;
  accountNumber: string;
}

// Where the money is, in the only three ways that matter to the withdrawal:
// gone (paid), definitely not gone (failed, with a reason to show), or
// still out there (pending).
export type PayoutOutcome = 'paid' | 'failed' | 'pending';

export interface PayoutState {
  outcome: PayoutOutcome;
  // The provider's id for this payout, once it has one.
  payoutId: string | null;
  // Its own state name, stored as it is so support can read it.
  providerState: string;
  // Why it failed, worded for the admin.
  error: string | null;
  // What to show the owner as the transfer reference.
  reference: string | null;
}

// The status a withdrawal takes from an outcome.
export const PAYOUT_OUTCOME_STATUS: Record<PayoutOutcome, WithdrawalStatus> = {
  paid: WithdrawalStatus.PAID,
  // Back to the queue, money still held: a failure is nearly always a
  // wrong account number, which a person has to look at.
  failed: WithdrawalStatus.PENDING,
  pending: WithdrawalStatus.PROCESSING,
};

// Nothing was sent — the request never reached the provider, or it refused
// it outright. The withdrawal stays `pending` and nobody is out of pocket.
export class PayoutUnsentError extends Error {}

// The provider may or may not have taken the order (a timeout, an
// unreadable answer). The withdrawal goes to `processing` and the reconcile
// cron finds out which, because paying twice is the one thing that must
// never happen.
export class PayoutUnknownError extends Error {}
