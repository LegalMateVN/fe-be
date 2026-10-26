import { PaymentProvider, TopupStatus } from '../enums/topup.enums';

// What TopupService needs from a payment gateway. Each gateway is one class
// implementing this; adding one (VNPay, ZaloPay...) means one more class and
// one more PaymentProvider value — the wallet side doesn't change.
export interface PaymentGateway {
  readonly provider: PaymentProvider;
  // How long a payment link stays payable at the gateway. The order expires
  // locally only after this, so a link that can still be paid is never
  // given up on.
  readonly linkLifetimeMinutes: number;

  // False when its keys are missing from the environment; the top-up page
  // then doesn't offer it.
  isConfigured(): boolean;

  // A test environment: payments move no real money (the page says so).
  isSandbox(): boolean;

  createPayment(request: CreatePaymentRequest): Promise<CreatedPayment>;

  // The gateway's own record of the order — the source of truth. Throws
  // GatewayError when the gateway can't answer for now.
  queryPayment(order: GatewayOrder): Promise<GatewayPaymentState>;

  // Checks a webhook / IPN body. Returns the orderCode it is about, or null
  // when it isn't genuinely from the gateway.
  verifyNotification(body: unknown): Promise<number | null>;

  // Best effort: stop an expired link from being paid later.
  cancelPayment(order: GatewayOrder): Promise<void>;
}

export interface GatewayOrder {
  orderCode: number;
  amount: number;
}

export interface CreatePaymentRequest extends GatewayOrder {
  // Where the gateway sends the user back, paid or not.
  returnUrl: string;
  expiresAt: Date;
}

export interface CreatedPayment {
  checkoutUrl: string;
  payload: Record<string, unknown>;
}

export interface GatewayPaymentState {
  status: TopupStatus;
  // What the gateway says was paid (VND); only meaningful when PAID.
  paidAmount: number;
  transactionId: string | null;
  payload: Record<string, unknown>;
}

// The gateway couldn't be reached or answered with an error we can't act on;
// the order stays as it is and is retried later.
export class GatewayError extends Error {}

export const PAYMENT_GATEWAYS = Symbol('PAYMENT_GATEWAYS');
