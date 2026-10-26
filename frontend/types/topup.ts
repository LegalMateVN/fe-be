// Mirrors backend/src/modules/topup (topup.enums.ts, topup.mapper.ts).

export type PaymentProvider = "payos" | "momo";

export type TopupStatus = "pending" | "paid" | "cancelled" | "expired" | "failed";

export interface TopupOrder {
  orderCode: number;
  provider: PaymentProvider;
  amount: number;
  status: TopupStatus;
  // Only while it can still be paid.
  checkoutUrl: string | null;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
}

export interface TopupProviderOption {
  provider: PaymentProvider;
  // Its keys are set on the backend.
  enabled: boolean;
  // A test environment: no real money moves.
  sandbox: boolean;
}

export interface TopupOptions {
  providers: TopupProviderOption[];
  minAmount: number;
  maxAmount: number;
}
