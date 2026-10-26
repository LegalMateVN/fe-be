import { TopupStatus } from '../enums/topup.enums';
import {
  isMomoSignatureValid,
  momoCreateRaw,
  momoOrderId,
  momoQueryRaw,
  momoResultRaw,
  momoStatus,
  orderCodeFromMomoOrderId,
  signMomo,
} from './momo-signature';

// MoMo's public sandbox credentials (developers.momo.vn test instructions,
// github.com/momo-wallet/payment).
const ACCESS_KEY = 'F8BBA842ECF85';
const SECRET_KEY = 'K951B6PE1waDMi640xX08PD3vg6EkVlz';

// A real redirect MoMo's sandbox sent back after a declined ATM payment —
// the signature was computed by MoMo, not by us.
const REAL_RESULT = {
  partnerCode: 'MOMO',
  orderId: 'LMPROBE1792493859898',
  requestId: 'LMPROBE1792493859898',
  amount: '10000',
  orderInfo: 'Nap tien vi LegalMate',
  orderType: 'momo_wallet',
  transId: '4868496801',
  resultCode: '1002',
  message: 'Transaction rejected by the issuers of the payment accounts.',
  payType: 'napas',
  responseTime: '1792493882011',
  extraData: '',
  signature: 'e9e7fcd4b845e56d13e468c64674856ef01e6ebbd46f2267335b4a9642c8878a',
};

describe('MoMo result signature', () => {
  it('matches a signature produced by MoMo', () => {
    expect(
      isMomoSignatureValid(
        SECRET_KEY,
        momoResultRaw(ACCESS_KEY, REAL_RESULT),
        REAL_RESULT.signature,
      ),
    ).toBe(true);
  });

  it('rejects a tampered field', () => {
    const tampered = { ...REAL_RESULT, resultCode: '0' };
    expect(
      isMomoSignatureValid(
        SECRET_KEY,
        momoResultRaw(ACCESS_KEY, tampered),
        REAL_RESULT.signature,
      ),
    ).toBe(false);
  });

  it('rejects another secret and a malformed signature', () => {
    const raw = momoResultRaw(ACCESS_KEY, REAL_RESULT);
    expect(isMomoSignatureValid('other', raw, REAL_RESULT.signature)).toBe(
      false,
    );
    expect(isMomoSignatureValid(SECRET_KEY, raw, 'not-hex')).toBe(false);
  });
});

describe('MoMo request signatures', () => {
  it('signs the create request in MoMo’s field order', () => {
    const raw = momoCreateRaw({
      accessKey: ACCESS_KEY,
      amount: 50000,
      extraData: '',
      ipnUrl: 'https://callback.url/notify',
      orderId: 'MOMO1',
      orderInfo: 'pay with MoMo',
      partnerCode: 'MOMO',
      redirectUrl: 'https://momo.vn/return',
      requestId: 'MOMO1',
      requestType: 'captureWallet',
    });
    expect(raw).toBe(
      'accessKey=F8BBA842ECF85&amount=50000&extraData=&ipnUrl=https://callback.url/notify&orderId=MOMO1&orderInfo=pay with MoMo&partnerCode=MOMO&redirectUrl=https://momo.vn/return&requestId=MOMO1&requestType=captureWallet',
    );
    expect(signMomo(SECRET_KEY, raw)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('signs the query request in MoMo’s field order', () => {
    expect(
      momoQueryRaw({
        accessKey: ACCESS_KEY,
        orderId: 'LEGALMATE1',
        partnerCode: 'MOMO',
        requestId: 'Q1',
      }),
    ).toBe(
      'accessKey=F8BBA842ECF85&orderId=LEGALMATE1&partnerCode=MOMO&requestId=Q1',
    );
  });
});

describe('MoMo order ids', () => {
  it('round-trips an order code', () => {
    expect(orderCodeFromMomoOrderId(momoOrderId(1792493859898123))).toBe(
      1792493859898123,
    );
  });

  it.each(['LMPROBE1', 'LEGALMATE', 'LEGALMATEabc', 'LEGALMATE-5'])(
    'ignores %p',
    (orderId) => {
      expect(orderCodeFromMomoOrderId(orderId)).toBeNull();
    },
  );
});

describe('momoStatus', () => {
  it.each([
    [0, TopupStatus.PAID],
    [1000, TopupStatus.PENDING],
    [9000, TopupStatus.PENDING],
    [1005, TopupStatus.EXPIRED],
    [1006, TopupStatus.CANCELLED],
    [1002, TopupStatus.FAILED],
    [1001, TopupStatus.FAILED],
  ])('maps %p to %p', (code, status) => {
    expect(momoStatus(code)).toBe(status);
  });

  it('knows nothing about system errors', () => {
    expect(momoStatus(99)).toBeNull();
    expect(momoStatus(11)).toBeNull();
  });
});
