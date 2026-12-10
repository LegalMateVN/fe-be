import { Injectable } from '@nestjs/common';
import { PaymentProvider } from './enums/topup.enums';

// Other payment links on the same gateway account than the wallet top-ups
// (the promotion fund, accountant-voucher.md § B2): PayOS calls one webhook
// for all of them. TopupService checks the signature, looks for a top-up
// first, and hands an order code it doesn't know to these. A module that
// creates its own payment links registers here, so the top-up module never
// has to know about it.
export type PaymentNotificationHandler = (
  provider: PaymentProvider,
  orderCode: number,
) => Promise<boolean>;

@Injectable()
export class PaymentNotificationRegistry {
  private readonly handlers: PaymentNotificationHandler[] = [];

  register(handler: PaymentNotificationHandler): void {
    this.handlers.push(handler);
  }

  // True once a handler recognised the order.
  async dispatch(
    provider: PaymentProvider,
    orderCode: number,
  ): Promise<boolean> {
    for (const handler of this.handlers) {
      if (await handler(provider, orderCode)) return true;
    }
    return false;
  }
}
