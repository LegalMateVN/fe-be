import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentProvider } from '../enums/topup.enums';
import {
  isMomoSignatureValid,
  MomoResultFields,
  momoCreateRaw,
  momoOrderId,
  momoQueryRaw,
  momoResultRaw,
  momoStatus,
  orderCodeFromMomoOrderId,
  signMomo,
} from './momo-signature';
import {
  CreatedPayment,
  CreatePaymentRequest,
  GatewayError,
  GatewayOrder,
  GatewayPaymentState,
  PaymentGateway,
} from './payment-gateway';

const REQUEST_TIMEOUT_MS = 15_000;
// MoMo shows this on its payment page; plain ASCII on purpose.
const ORDER_INFO = 'Nap tien vi LegalMateVN';
// Lets the user pick the MoMo wallet, a domestic ATM card or Visa/Master.
const REQUEST_TYPE = 'payWithMethod';

interface MomoSettings {
  endpoint: string;
  partnerCode: string;
  accessKey: string;
  secretKey: string;
}

// MoMo payment gateway API v2 (MOMO_* in .env; the sandbox uses MoMo's public
// test credentials, see .env.example).
@Injectable()
export class MomoGateway implements PaymentGateway {
  readonly provider = PaymentProvider.MOMO;
  // A MoMo link stays payable for about 100 minutes and MoMo ignores a
  // shorter expiry, so the order is kept open a little longer than that.
  readonly linkLifetimeMinutes = 110;

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return this.settings() !== null;
  }

  isSandbox(): boolean {
    return /\/\/test-payment\./.test(this.settings()?.endpoint ?? '');
  }

  async createPayment(request: CreatePaymentRequest): Promise<CreatedPayment> {
    const settings = this.requireSettings();
    const orderId = momoOrderId(request.orderCode);
    const fields = {
      accessKey: settings.accessKey,
      amount: request.amount,
      extraData: '',
      ipnUrl: this.ipnUrl(),
      orderId,
      orderInfo: ORDER_INFO,
      partnerCode: settings.partnerCode,
      redirectUrl: request.returnUrl,
      requestId: orderId,
      requestType: REQUEST_TYPE,
    };
    const result = await this.call(settings, '/v2/gateway/api/create', {
      ...fields,
      partnerName: 'LegalMateVN',
      storeId: 'LegalMate',
      lang: 'vi',
      autoCapture: true,
      signature: signMomo(settings.secretKey, momoCreateRaw(fields)),
    });
    if (result.resultCode !== 0 || typeof result.payUrl !== 'string') {
      throw new GatewayError(
        `MoMo create failed: ${String(result.resultCode)} ${String(result.message)}`,
      );
    }
    return { checkoutUrl: result.payUrl, payload: result };
  }

  async queryPayment(order: GatewayOrder): Promise<GatewayPaymentState> {
    const settings = this.requireSettings();
    const orderId = momoOrderId(order.orderCode);
    // A request id is single-use at MoMo; the order id stays the same.
    const requestId = `${orderId}Q${Date.now()}`;
    const result = await this.call(settings, '/v2/gateway/api/query', {
      partnerCode: settings.partnerCode,
      requestId,
      orderId,
      lang: 'vi',
      signature: signMomo(
        settings.secretKey,
        momoQueryRaw({
          accessKey: settings.accessKey,
          orderId,
          partnerCode: settings.partnerCode,
          requestId,
        }),
      ),
    });
    const status = momoStatus(Number(result.resultCode));
    if (status === null) {
      throw new GatewayError(
        `MoMo query of ${orderId}: ${String(result.resultCode)} ${String(result.message)}`,
      );
    }
    return {
      status,
      paidAmount: Number(result.amount),
      transactionId:
        typeof result.transId === 'number' && result.transId > 0
          ? String(result.transId)
          : null,
      payload: result,
    };
  }

  verifyNotification(body: unknown): Promise<number | null> {
    const settings = this.settings();
    if (
      !settings ||
      !isMomoResult(body) ||
      body.partnerCode !== settings.partnerCode
    ) {
      return Promise.resolve(null);
    }
    const isGenuine = isMomoSignatureValid(
      settings.secretKey,
      momoResultRaw(settings.accessKey, body),
      body.signature,
    );
    return Promise.resolve(
      isGenuine ? orderCodeFromMomoOrderId(body.orderId) : null,
    );
  }

  // An unpaid MoMo link can't be cancelled; it expires on its own.
  cancelPayment(): Promise<void> {
    return Promise.resolve();
  }

  private settings(): MomoSettings | null {
    const read = (key: string) =>
      this.configService.get<string>(key)?.trim() ?? '';
    const settings = {
      endpoint: read('MOMO_ENDPOINT'),
      partnerCode: read('MOMO_PARTNER_CODE'),
      accessKey: read('MOMO_ACCESS_KEY'),
      secretKey: read('MOMO_SECRET_KEY'),
    };
    return Object.values(settings).every(Boolean) ? settings : null;
  }

  private requireSettings(): MomoSettings {
    const settings = this.settings();
    if (!settings) throw new GatewayError('MoMo is not configured');
    return settings;
  }

  // MoMo calls this server to server, so it must be reachable from the
  // internet — PAYMENT_WEBHOOK_BASE_URL (e.g. a cloudflared tunnel) when the
  // backend runs on localhost. Without it the order is still confirmed by
  // asking MoMo (TopupService.sync).
  private ipnUrl(): string {
    const base =
      this.configService.get<string>('PAYMENT_WEBHOOK_BASE_URL')?.trim() ||
      this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL');
    return `${base.replace(/\/$/, '')}/payments/momo/ipn`;
  }

  private async call(
    settings: MomoSettings,
    path: string,
    body: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    try {
      const response = await fetch(`${settings.endpoint}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      return (await response.json()) as Record<string, unknown>;
    } catch (error) {
      throw new GatewayError(`MoMo ${path} unreachable: ${String(error)}`);
    }
  }
}

function isMomoResult(body: unknown): body is MomoResultFields {
  if (typeof body !== 'object' || body === null) return false;
  const fields: (keyof MomoResultFields)[] = [
    'partnerCode',
    'orderId',
    'requestId',
    'amount',
    'orderInfo',
    'orderType',
    'transId',
    'resultCode',
    'message',
    'payType',
    'responseTime',
    'extraData',
    'signature',
  ];
  return fields.every((field) => field in body);
}
