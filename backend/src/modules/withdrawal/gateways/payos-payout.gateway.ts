import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Payout, PayOS, PayoutTransactionState } from '@payos/node';
import {
  PayoutGateway,
  PayoutRequest,
  PayoutState,
  PayoutOutcome,
  PayoutUnknownError,
  PayoutUnsentError,
} from './payout-gateway';

// What PayOS calls a transaction's state, and what it means for the money
// (phase2-data-model.md §3.3, "Chi hộ tự động"). Anything still moving is
// `pending` and gets asked about again.
const OUTCOMES: Record<PayoutTransactionState, PayoutOutcome> = {
  SUCCEEDED: 'paid',
  FAILED: 'failed',
  CANCELLED: 'failed',
  REVERSED: 'failed',
  RECEIVED: 'pending',
  PROCESSING: 'pending',
  ON_HOLD: 'pending',
};

// PayOS Chi hộ through the official SDK (PAYOS_PAYOUT_* in .env, from the
// "Kênh chuyển tiền" at my.payos.vn; they fall back to the collecting
// channel's keys, which is right when both live on the same channel).
//
// Sending is the one call where being unsure matters: a timeout must not
// look like a failure, or the same money could be sent twice. Hence
// PayoutUnsentError (certainly nothing happened) versus
// PayoutUnknownError (ask again later).
@Injectable()
export class PayosPayoutGateway implements PayoutGateway {
  private readonly logger = new Logger(PayosPayoutGateway.name);
  private client: PayOS | null = null;

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return (
      this.configService.get<string>('PAYOS_PAYOUT_ENABLED')?.trim() ===
        'true' && this.keys() !== null
    );
  }

  async availableBalance(): Promise<number | null> {
    try {
      const account = await this.payos().payoutsAccount.balance();
      const balance = Number(account.balance);
      return Number.isFinite(balance) ? balance : null;
    } catch (error) {
      // Not knowing the balance is not a reason to refuse the payout; PayOS
      // refuses it itself if there is not enough.
      this.logger.warn(`PayOS payout balance unavailable: ${String(error)}`);
      return null;
    }
  }

  async send(request: PayoutRequest): Promise<PayoutState> {
    let payout: Payout;
    try {
      payout = await this.payos().payouts.create(
        {
          referenceId: request.referenceId,
          amount: request.amount,
          description: request.description,
          toBin: request.bankBin,
          toAccountNumber: request.accountNumber,
        },
        request.idempotencyKey,
      );
    } catch (error) {
      if (isRefusal(error)) {
        throw new PayoutUnsentError(describe(error));
      }
      // A timeout or an answer we cannot read: PayOS may well have taken
      // it. Never retried blindly — the reconcile pass asks.
      throw new PayoutUnknownError(describe(error));
    }
    return this.toState(payout);
  }

  async query(payout: {
    payoutId: string | null;
    referenceId: string;
  }): Promise<PayoutState | null> {
    const found = payout.payoutId
      ? await this.payos().payouts.get(payout.payoutId)
      : await this.findByReference(payout.referenceId);
    return found ? this.toState(found) : null;
  }

  // Sending can fail after PayOS took the order but before we learned its
  // id; the reference is ours, so it is how such a payout is found again.
  private async findByReference(referenceId: string): Promise<Payout | null> {
    const page = await this.payos().payouts.list({
      referenceId,
      limit: 1,
      offset: 0,
    });
    return page.data[0] ?? null;
  }

  // A payout carries one transaction for us (one bank account, one
  // amount); its state is the money's state.
  private toState(payout: Payout): PayoutState {
    const transaction = payout.transactions[0] ?? null;
    const state = transaction?.state ?? null;
    return {
      outcome: state ? (OUTCOMES[state] ?? 'pending') : 'pending',
      payoutId: payout.id,
      providerState: state ?? payout.approvalState,
      error: transaction?.errorMessage ?? null,
      reference: transaction?.reference ?? null,
    };
  }

  private keys() {
    const read = (key: string, fallback: string) =>
      this.configService.get<string>(key)?.trim() ||
      this.configService.get<string>(fallback)?.trim() ||
      '';
    const keys = {
      clientId: read('PAYOS_PAYOUT_CLIENT_ID', 'PAYOS_CLIENT_ID'),
      apiKey: read('PAYOS_PAYOUT_API_KEY', 'PAYOS_API_KEY'),
      checksumKey: read('PAYOS_PAYOUT_CHECKSUM_KEY', 'PAYOS_CHECKSUM_KEY'),
    };
    return Object.values(keys).every(Boolean) ? keys : null;
  }

  private payos(): PayOS {
    const keys = this.keys();
    if (!keys) throw new PayoutUnsentError('PayOS payouts are not configured');
    this.client ??= new PayOS({ ...keys, logLevel: 'off' });
    return this.client;
  }
}

// A 4xx from PayOS means it read the order and said no, so nothing was
// sent. Anything else (timeout, 5xx, no response) leaves it open.
function isRefusal(error: unknown): boolean {
  const status =
    (error as { status?: number; statusCode?: number })?.status ??
    (error as { statusCode?: number })?.statusCode;
  return typeof status === 'number' && status >= 400 && status < 500;
}

// Kept short and free of anything that could quote a key.
function describe(error: unknown): string {
  const message = (error as { message?: string })?.message;
  return (message ?? 'PayOS payout failed').slice(0, 300);
}
