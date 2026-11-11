// Values mirror the Postgres enums created in CreateTopupOrders1700000000041.

export enum PaymentProvider {
  PAYOS = 'payos',
  MOMO = 'momo',
}

// Where the top-up was started, so the gateway sends the user back there:
// the web's result page, or the mobile app through its own URL scheme
// (mobile-app.md §7).
export enum TopupClient {
  WEB = 'web',
  APP = 'app',
}

// pending → paid (wallet credited) | cancelled | expired | failed. A gateway
// confirming payment wins even over cancelled/expired: the money arrived.
export enum TopupStatus {
  PENDING = 'pending',
  PAID = 'paid',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
  FAILED = 'failed',
}

// Shown in the owner's wallet history next to the top-up.
export const PROVIDER_LABEL: Record<PaymentProvider, string> = {
  [PaymentProvider.PAYOS]: 'PayOS',
  [PaymentProvider.MOMO]: 'MoMo',
};
