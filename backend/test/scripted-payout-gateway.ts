import {
  PayoutGateway,
  PayoutRequest,
  PayoutState,
} from 'src/modules/withdrawal/gateways/payout-gateway';

// A payout provider whose answers the test writes, so every branch —
// sent, refused, uncertain, failed, never received — runs without PayOS
// and without real money (phase2-data-model.md §3.3, "Chi hộ tự động").
export class ScriptedPayoutGateway implements PayoutGateway {
  configured = true;
  balance: number | null = 10_000_000;
  // What send() does: a state to return, or an error to throw.
  sendResult: PayoutState | Error = pendingState();
  // The same per referenceId, ahead of sendResult, for a batch whose
  // requests come back differently.
  sendResults = new Map<string, PayoutState | Error>();
  // What query() answers per referenceId; null means "PayOS has no such
  // payout", which is what an order that never arrived looks like.
  states = new Map<string, PayoutState | null>();
  // Every order that was actually sent, newest last.
  sent: PayoutRequest[] = [];

  isConfigured(): boolean {
    return this.configured;
  }

  availableBalance(): Promise<number | null> {
    return Promise.resolve(this.balance);
  }

  send(request: PayoutRequest): Promise<PayoutState> {
    this.sent.push(request);
    const result = this.sendResults.get(request.referenceId) ?? this.sendResult;
    if (result instanceof Error) return Promise.reject(result);
    return Promise.resolve(result);
  }

  query(payout: {
    payoutId: string | null;
    referenceId: string;
  }): Promise<PayoutState | null> {
    return Promise.resolve(this.states.get(payout.referenceId) ?? null);
  }
}

export function pendingState(
  overrides: Partial<PayoutState> = {},
): PayoutState {
  return {
    outcome: 'pending',
    payoutId: 'payout-1',
    providerState: 'PROCESSING',
    error: null,
    reference: null,
    ...overrides,
  };
}

export function paidState(reference = 'FT123456'): PayoutState {
  return {
    outcome: 'paid',
    payoutId: 'payout-1',
    providerState: 'SUCCEEDED',
    error: null,
    reference,
  };
}

export function failedState(error = 'Tài khoản không tồn tại'): PayoutState {
  return {
    outcome: 'failed',
    payoutId: 'payout-1',
    providerState: 'FAILED',
    error,
    reference: null,
  };
}
