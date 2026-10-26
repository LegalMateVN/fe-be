import { ConfigService } from '@nestjs/config';
import { PayOS, Webhook, WebhookData } from '@payos/node';
import { createHmac } from 'crypto';
import { TopupStatus } from '../enums/topup.enums';
import { GatewayError } from './payment-gateway';
import { PayosGateway } from './payos.gateway';

// Webhook checks with made-up keys: the signature is produced by the PayOS
// SDK's own crypto, the same way PayOS signs real webhooks.
const KEYS = {
  PAYOS_CLIENT_ID: 'test-client',
  PAYOS_API_KEY: 'test-api-key',
  PAYOS_CHECKSUM_KEY: 'test-checksum-key',
};

function gatewayWith(env: Record<string, string>): PayosGateway {
  return new PayosGateway({
    get: (key: string) => env[key],
  } as unknown as ConfigService);
}

const DATA: WebhookData = {
  orderCode: 1792493859898123,
  amount: 50000,
  description: 'LegalMate',
  accountNumber: '12345678',
  reference: 'TF230204212323',
  transactionDateTime: '2026-10-20 18:25:00',
  currency: 'VND',
  paymentLinkId: '124c33293c43417ab7879e14c8d9eb18',
  code: '00',
  desc: 'Thành công',
  counterAccountBankId: '',
  counterAccountBankName: '',
  counterAccountName: '',
  counterAccountNumber: '',
  virtualAccountName: '',
  virtualAccountNumber: '',
};

async function signedWebhook(
  data: WebhookData,
  checksumKey = KEYS.PAYOS_CHECKSUM_KEY,
): Promise<Webhook> {
  const sdk = new PayOS({
    clientId: KEYS.PAYOS_CLIENT_ID,
    apiKey: KEYS.PAYOS_API_KEY,
    checksumKey,
    logLevel: 'off',
  });
  const signature = await sdk.crypto.createSignatureFromObj(data, checksumKey);
  return {
    code: '00',
    desc: 'success',
    success: true,
    data,
    signature: signature!,
  };
}

describe('PayosGateway', () => {
  it('is only configured with all three keys', () => {
    expect(gatewayWith(KEYS).isConfigured()).toBe(true);
    expect(
      gatewayWith({ ...KEYS, PAYOS_CHECKSUM_KEY: '  ' }).isConfigured(),
    ).toBe(false);
    expect(gatewayWith({}).isConfigured()).toBe(false);
  });

  it('accepts a genuine webhook and returns its order code', async () => {
    const webhook = await signedWebhook(DATA);
    await expect(gatewayWith(KEYS).verifyNotification(webhook)).resolves.toBe(
      DATA.orderCode,
    );
  });

  it('rejects a webhook whose data was changed', async () => {
    const webhook = await signedWebhook(DATA);
    webhook.data = { ...webhook.data, amount: 5_000_000 };
    await expect(
      gatewayWith(KEYS).verifyNotification(webhook),
    ).resolves.toBeNull();
  });

  it('rejects a webhook signed with another key, or not signed', async () => {
    const forged = await signedWebhook(DATA, 'someone-elses-key');
    await expect(
      gatewayWith(KEYS).verifyNotification(forged),
    ).resolves.toBeNull();
    await expect(
      gatewayWith(KEYS).verifyNotification({ data: DATA }),
    ).resolves.toBeNull();
    await expect(
      gatewayWith(KEYS).verifyNotification('junk'),
    ).resolves.toBeNull();
  });

  it('accepts nothing when PayOS is not configured', async () => {
    const webhook = await signedWebhook(DATA);
    await expect(
      gatewayWith({}).verifyNotification(webhook),
    ).resolves.toBeNull();
  });
});

// The HTTP calls the SDK makes for us, with fetch stubbed: the request PayOS
// receives (endpoint, headers, fields, signature) and a signed answer in
// PayOS's response format, which the SDK checks before returning.
describe('PayosGateway API calls', () => {
  const sdk = new PayOS({
    clientId: KEYS.PAYOS_CLIENT_ID,
    apiKey: KEYS.PAYOS_API_KEY,
    checksumKey: KEYS.PAYOS_CHECKSUM_KEY,
    logLevel: 'off',
  });
  let fetchSpy: jest.SpiedFunction<typeof fetch>;

  // PayOS answers { code, desc, data, signature }, signed over data.
  async function payosAnswer(data: object): Promise<Response> {
    const signature = await sdk.crypto.createSignatureFromObj(
      data,
      KEYS.PAYOS_CHECKSUM_KEY,
    );
    return new Response(
      JSON.stringify({ code: '00', desc: 'success', data, signature }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }

  function sentRequest(call = 0) {
    const [url, init] = fetchSpy.mock.calls[call];
    const headers = new Headers(init?.headers);
    return {
      url: url instanceof Request ? url.url : url.toString(),
      method: init?.method,
      clientId: headers.get('x-client-id'),
      apiKey: headers.get('x-api-key'),
      body:
        typeof init?.body === 'string'
          ? (JSON.parse(init.body) as Record<string, unknown>)
          : null,
    };
  }

  beforeEach(() => {
    fetchSpy = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('creates a payment link with a correctly signed request', async () => {
    const expiresAt = new Date('2026-10-20T12:15:00Z');
    fetchSpy.mockResolvedValueOnce(
      await payosAnswer({
        bin: '970422',
        accountNumber: '0123456789',
        accountName: 'NGUYEN DUC HUNG',
        amount: 50000,
        description: 'LegalMate',
        orderCode: 1792493859898123,
        currency: 'VND',
        paymentLinkId: 'abc123',
        status: 'PENDING',
        expiredAt: expiresAt.getTime() / 1000,
        checkoutUrl: 'https://pay.payos.vn/web/abc123',
        qrCode: '000201...',
      }),
    );

    const payment = await gatewayWith(KEYS).createPayment({
      orderCode: 1792493859898123,
      amount: 50000,
      returnUrl: 'http://localhost:23001/wallet/topups/1792493859898123',
      expiresAt,
    });

    expect(payment.checkoutUrl).toBe('https://pay.payos.vn/web/abc123');
    const request = sentRequest();
    expect(request).toMatchObject({
      url: 'https://api-merchant.payos.vn/v2/payment-requests',
      method: 'POST',
      clientId: KEYS.PAYOS_CLIENT_ID,
      apiKey: KEYS.PAYOS_API_KEY,
    });
    expect(request.body).toMatchObject({
      orderCode: 1792493859898123,
      amount: 50000,
      description: 'LegalMate',
      returnUrl: 'http://localhost:23001/wallet/topups/1792493859898123',
      cancelUrl: 'http://localhost:23001/wallet/topups/1792493859898123',
      expiredAt: expiresAt.getTime() / 1000,
    });
    // PayOS's documented scheme: HMAC-SHA256 over the five fields, sorted.
    const expected = createHmac('sha256', KEYS.PAYOS_CHECKSUM_KEY)
      .update(
        'amount=50000&cancelUrl=http://localhost:23001/wallet/topups/1792493859898123&description=LegalMate&orderCode=1792493859898123&returnUrl=http://localhost:23001/wallet/topups/1792493859898123',
      )
      .digest('hex');
    expect(request.body?.signature).toBe(expected);
  });

  it.each([
    ['PAID', 50000, TopupStatus.PAID],
    ['PENDING', 0, TopupStatus.PENDING],
    ['UNDERPAID', 20000, TopupStatus.PENDING],
    ['CANCELLED', 0, TopupStatus.CANCELLED],
    ['EXPIRED', 0, TopupStatus.EXPIRED],
  ] as const)(
    'reads a %s payment link back by order code',
    async (status, amountPaid, expected) => {
      fetchSpy.mockResolvedValueOnce(
        await payosAnswer({
          id: 'abc123',
          orderCode: 1792493859898123,
          amount: 50000,
          amountPaid,
          amountRemaining: 50000 - amountPaid,
          status,
          createdAt: '2026-10-20T12:00:00+07:00',
          transactions:
            amountPaid > 0
              ? [
                  {
                    reference: 'FT26293XYZ',
                    amount: amountPaid,
                    accountNumber: '0123456789',
                    description: 'LegalMate',
                    transactionDateTime: '2026-10-20 12:05:00',
                    virtualAccountName: null,
                    virtualAccountNumber: null,
                    counterAccountBankId: null,
                    counterAccountBankName: null,
                    counterAccountName: null,
                    counterAccountNumber: null,
                  },
                ]
              : [],
          cancellationReason: null,
          canceledAt: null,
        }),
      );

      const state = await gatewayWith(KEYS).queryPayment({
        orderCode: 1792493859898123,
        amount: 50000,
      });

      expect(sentRequest()).toMatchObject({
        url: 'https://api-merchant.payos.vn/v2/payment-requests/1792493859898123',
        method: 'GET',
      });
      expect(state).toMatchObject({
        status: expected,
        paidAmount: amountPaid,
        transactionId: amountPaid > 0 ? 'FT26293XYZ' : null,
      });
    },
  );

  it('turns a PayOS error into a GatewayError the order can wait out', async () => {
    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({ code: '101', desc: 'Đơn thanh toán không tồn tại' }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    await expect(
      gatewayWith(KEYS).queryPayment({ orderCode: 1, amount: 50000 }),
    ).rejects.toBeInstanceOf(GatewayError);
  });

  it('rejects an answer whose signature PayOS did not make', async () => {
    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({
          code: '00',
          desc: 'success',
          data: { status: 'PAID', amountPaid: 50000, transactions: [] },
          signature: 'forged',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    await expect(
      gatewayWith(KEYS).queryPayment({ orderCode: 1, amount: 50000 }),
    ).rejects.toBeInstanceOf(GatewayError);
  });

  it('cancels an expired link by order code', async () => {
    fetchSpy.mockResolvedValueOnce(
      await payosAnswer({ id: 'abc123', orderCode: 7, status: 'CANCELLED' }),
    );
    await gatewayWith(KEYS).cancelPayment({ orderCode: 7, amount: 50000 });
    expect(sentRequest()).toMatchObject({
      url: 'https://api-merchant.payos.vn/v2/payment-requests/7/cancel',
      method: 'POST',
      body: { cancellationReason: 'Expired' },
    });
  });
});
