import {
  CreatePaymentRequest,
  CreatedPayment,
  GatewayError,
  GatewayOrder,
  GatewayPaymentState,
  PaymentGateway,
} from 'src/modules/topup/gateways/payment-gateway';
import {
  PaymentProvider,
  TopupStatus,
} from 'src/modules/topup/enums/topup.enums';

// A gateway whose answers the test writes, so the top-up branches — paid,
// races, a wrong amount, a late payment, expiry, a gateway that can't
// answer, forged notifications — run without PayOS or MoMo. Shared by
// topup.e2e-spec.ts and money-loop.e2e-spec.ts. (The real MoMo sandbox
// flow is covered by the API script.)
export class ScriptedGateway implements PaymentGateway {
  readonly provider = PaymentProvider.PAYOS;
  readonly linkLifetimeMinutes = 15;
  configured = true;
  failCreate = false;
  // What queryPayment answers per orderCode; an Error is thrown instead.
  states = new Map<number, Partial<GatewayPaymentState> | Error>();
  cancelled: number[] = [];
  // The returnUrl of each createPayment, in order.
  returnUrls: string[] = [];

  isConfigured() {
    return this.configured;
  }

  isSandbox() {
    return false;
  }

  createPayment(order: CreatePaymentRequest): Promise<CreatedPayment> {
    this.returnUrls.push(order.returnUrl);
    if (this.failCreate) return Promise.reject(new GatewayError('down'));
    return Promise.resolve({
      checkoutUrl: `https://gateway.test/pay/${order.orderCode}`,
      payload: {},
    });
  }

  queryPayment(order: GatewayOrder): Promise<GatewayPaymentState> {
    const state = this.states.get(order.orderCode) ?? {};
    if (state instanceof Error) return Promise.reject(state);
    return Promise.resolve({
      status: TopupStatus.PENDING,
      paidAmount: order.amount,
      transactionId: null,
      payload: { scripted: true },
      ...state,
    });
  }

  verifyNotification(body: unknown): Promise<number | null> {
    const { orderCode, sig } = body as { orderCode: number; sig: string };
    return Promise.resolve(sig === 'genuine' ? orderCode : null);
  }

  cancelPayment(order: GatewayOrder): Promise<void> {
    this.cancelled.push(order.orderCode);
    return Promise.resolve();
  }
}
