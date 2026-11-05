import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentLinkStatus, PayOS, Webhook } from '@payos/node';
import { PaymentProvider, TopupStatus } from '../enums/topup.enums';
import {
  CreatedPayment,
  CreatePaymentRequest,
  GatewayError,
  GatewayOrder,
  GatewayPaymentState,
  PaymentGateway,
} from './payment-gateway';

// Shown on the PayOS page and in the bank transfer. PayOS allows only 9
// characters for bank accounts not linked through PayOS, so the brand
// "LegalMateVN" (11) doesn't fit.
const DESCRIPTION = 'LegalMate';

const PAYOS_STATUS: Record<PaymentLinkStatus, TopupStatus> = {
  PAID: TopupStatus.PAID,
  PENDING: TopupStatus.PENDING,
  PROCESSING: TopupStatus.PENDING,
  // Part of the amount arrived; stays pending until PayOS reports PAID (or
  // support sorts it out from providerPayload).
  UNDERPAID: TopupStatus.PENDING,
  CANCELLED: TopupStatus.CANCELLED,
  EXPIRED: TopupStatus.EXPIRED,
  FAILED: TopupStatus.FAILED,
};

// PayOS (VietQR bank transfer) through its official SDK, @payos/node
// (PAYOS_CLIENT_ID / PAYOS_API_KEY / PAYOS_CHECKSUM_KEY in .env, from the
// payment channel at my.payos.vn).
@Injectable()
export class PayosGateway implements PaymentGateway {
  readonly provider = PaymentProvider.PAYOS;
  // PayOS enforces the expiredAt we send.
  readonly linkLifetimeMinutes = 15;
  private client: PayOS | null = null;

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return this.keys() !== null;
  }

  // PayOS has no sandbox; its links take real transfers.
  isSandbox(): boolean {
    return false;
  }

  async createPayment(request: CreatePaymentRequest): Promise<CreatedPayment> {
    try {
      const link = await this.payos().paymentRequests.create({
        orderCode: request.orderCode,
        amount: request.amount,
        description: DESCRIPTION,
        returnUrl: request.returnUrl,
        cancelUrl: request.returnUrl,
        expiredAt: Math.floor(request.expiresAt.getTime() / 1000),
      });
      return { checkoutUrl: link.checkoutUrl, payload: { ...link } };
    } catch (error) {
      throw new GatewayError(`PayOS create failed: ${String(error)}`);
    }
  }

  async queryPayment(order: GatewayOrder): Promise<GatewayPaymentState> {
    try {
      const link = await this.payos().paymentRequests.get(order.orderCode);
      return {
        status: PAYOS_STATUS[link.status] ?? TopupStatus.PENDING,
        paidAmount: link.amountPaid,
        transactionId: link.transactions[0]?.reference ?? null,
        payload: { ...link },
      };
    } catch (error) {
      throw new GatewayError(`PayOS query failed: ${String(error)}`);
    }
  }

  async verifyNotification(body: unknown): Promise<number | null> {
    if (!this.isConfigured()) return null;
    try {
      const data = await this.payos().webhooks.verify(body as Webhook);
      return data.orderCode;
    } catch {
      return null;
    }
  }

  async cancelPayment(order: GatewayOrder): Promise<void> {
    await this.payos()
      .paymentRequests.cancel(order.orderCode, 'Expired')
      .catch(() => undefined);
  }

  private keys() {
    const read = (key: string) =>
      this.configService.get<string>(key)?.trim() ?? '';
    const keys = {
      clientId: read('PAYOS_CLIENT_ID'),
      apiKey: read('PAYOS_API_KEY'),
      checksumKey: read('PAYOS_CHECKSUM_KEY'),
    };
    return Object.values(keys).every(Boolean) ? keys : null;
  }

  private payos(): PayOS {
    const keys = this.keys();
    if (!keys) throw new GatewayError('PayOS is not configured');
    this.client ??= new PayOS({ ...keys, logLevel: 'off' });
    return this.client;
  }
}
