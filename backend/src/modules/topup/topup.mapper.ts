import { TopupOrder } from './entities/topup-order.entity';
import { PaymentProvider, TopupStatus } from './enums/topup.enums';

export interface TopupOrderResponse {
  orderCode: number;
  provider: PaymentProvider;
  amount: number;
  status: TopupStatus;
  // Only while it can still be paid.
  checkoutUrl: string | null;
  expiresAt: Date;
  paidAt: Date | null;
  createdAt: Date;
}

export interface TopupProviderOption {
  provider: PaymentProvider;
  enabled: boolean;
  sandbox: boolean;
}

export function toTopupOrderResponse(order: TopupOrder): TopupOrderResponse {
  return {
    orderCode: order.orderCode,
    provider: order.provider,
    amount: order.amount,
    status: order.status,
    checkoutUrl:
      order.status === TopupStatus.PENDING ? order.checkoutUrl : null,
    expiresAt: order.expiresAt,
    paidAt: order.paidAt,
    createdAt: order.createdAt,
  };
}
