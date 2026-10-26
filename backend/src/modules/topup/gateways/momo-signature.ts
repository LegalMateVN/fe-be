import { createHmac, timingSafeEqual } from 'crypto';
import { TopupStatus } from '../enums/topup.enums';

// MoMo's payment gateway API v2 (developers.momo.vn, sample code in
// github.com/momo-wallet/payment). Every request and notification is signed
// with HMAC-SHA256 over "key=value&..." in a fixed key order; these builders
// are the only place that order lives. Pure, so momo-signature.spec.ts checks
// them against a signature MoMo itself produced.

// The shared MoMo sandbox partner is used by everyone testing against it, so
// a bare number would collide with other people's orders.
const ORDER_ID_PREFIX = 'LEGALMATE';

export function momoOrderId(orderCode: number): string {
  return `${ORDER_ID_PREFIX}${orderCode}`;
}

export function orderCodeFromMomoOrderId(orderId: string): number | null {
  if (!orderId.startsWith(ORDER_ID_PREFIX)) return null;
  const orderCode = Number(orderId.slice(ORDER_ID_PREFIX.length));
  return Number.isSafeInteger(orderCode) && orderCode > 0 ? orderCode : null;
}

export function signMomo(secretKey: string, raw: string): string {
  return createHmac('sha256', secretKey).update(raw).digest('hex');
}

export function isMomoSignatureValid(
  secretKey: string,
  raw: string,
  signature: string,
): boolean {
  const expected = Buffer.from(signMomo(secretKey, raw), 'hex');
  const actual = Buffer.from(signature, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export interface MomoCreateFields {
  accessKey: string;
  amount: number;
  extraData: string;
  ipnUrl: string;
  orderId: string;
  orderInfo: string;
  partnerCode: string;
  redirectUrl: string;
  requestId: string;
  requestType: string;
}

export function momoCreateRaw(f: MomoCreateFields): string {
  return `accessKey=${f.accessKey}&amount=${f.amount}&extraData=${f.extraData}&ipnUrl=${f.ipnUrl}&orderId=${f.orderId}&orderInfo=${f.orderInfo}&partnerCode=${f.partnerCode}&redirectUrl=${f.redirectUrl}&requestId=${f.requestId}&requestType=${f.requestType}`;
}

export function momoQueryRaw(f: {
  accessKey: string;
  orderId: string;
  partnerCode: string;
  requestId: string;
}): string {
  return `accessKey=${f.accessKey}&orderId=${f.orderId}&partnerCode=${f.partnerCode}&requestId=${f.requestId}`;
}

// The payment result, as MoMo sends it both to ipnUrl (JSON body) and to
// redirectUrl (query string).
export interface MomoResultFields {
  partnerCode: string;
  orderId: string;
  requestId: string;
  amount: number | string;
  orderInfo: string;
  orderType: string;
  transId: number | string;
  resultCode: number | string;
  message: string;
  payType: string;
  responseTime: number | string;
  extraData: string;
  signature: string;
}

export function momoResultRaw(accessKey: string, f: MomoResultFields): string {
  return `accessKey=${accessKey}&amount=${f.amount}&extraData=${f.extraData}&message=${f.message}&orderId=${f.orderId}&orderInfo=${f.orderInfo}&orderType=${f.orderType}&partnerCode=${f.partnerCode}&payType=${f.payType}&requestId=${f.requestId}&responseTime=${f.responseTime}&resultCode=${f.resultCode}&transId=${f.transId}`;
}

// MoMo resultCode → our status; null for codes that say nothing about the
// payment itself (system errors, bad requests) — the order stays pending
// and is asked about again later.
const MOMO_RESULT: Record<number, TopupStatus> = {
  0: TopupStatus.PAID,
  // Initiated, being processed, authorized.
  1000: TopupStatus.PENDING,
  7000: TopupStatus.PENDING,
  7002: TopupStatus.PENDING,
  9000: TopupStatus.PENDING,
  // The payment link / QR code expired.
  1005: TopupStatus.EXPIRED,
  // Cancelled by the user or the merchant.
  1003: TopupStatus.CANCELLED,
  1006: TopupStatus.CANCELLED,
  1017: TopupStatus.CANCELLED,
  // Declined: insufficient funds, rejected by the issuer, over the limit,
  // inactive or restricted account.
  1001: TopupStatus.FAILED,
  1002: TopupStatus.FAILED,
  1004: TopupStatus.FAILED,
  1007: TopupStatus.FAILED,
  1026: TopupStatus.FAILED,
  4001: TopupStatus.FAILED,
  4002: TopupStatus.FAILED,
  4100: TopupStatus.FAILED,
};

export function momoStatus(resultCode: number): TopupStatus | null {
  return MOMO_RESULT[resultCode] ?? null;
}
