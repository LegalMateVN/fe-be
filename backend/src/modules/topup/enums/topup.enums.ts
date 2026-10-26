// Values mirror the Postgres enums created in CreateTopupOrders1700000000040.

export enum PaymentProvider {
  PAYOS = 'payos',
  MOMO = 'momo',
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
