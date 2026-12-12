import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationModule } from '../notification/notification.module';
import { WalletModule } from '../wallet/wallet.module';
import { TopupOrder } from './entities/topup-order.entity';
import { MomoGateway } from './gateways/momo.gateway';
import { PAYMENT_GATEWAYS } from './gateways/payment-gateway';
import { PayosGateway } from './gateways/payos.gateway';
import { PaymentNotificationRegistry } from './payment-notification.registry';
import { PaymentWebhookController } from './payment-webhook.controller';
import { TopupController } from './topup.controller';
import { TopupService } from './topup.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([TopupOrder]),
    WalletModule,
    NotificationModule,
  ],
  controllers: [TopupController, PaymentWebhookController],
  providers: [
    PayosGateway,
    MomoGateway,
    // Every gateway TopupService can use; add new ones here.
    {
      provide: PAYMENT_GATEWAYS,
      useFactory: (payos: PayosGateway, momo: MomoGateway) => [payos, momo],
      inject: [PayosGateway, MomoGateway],
    },
    TopupService,
    PaymentNotificationRegistry,
  ],
  // For the promotion fund (accountant-voucher.md § B2), which takes money
  // in through the same PayOS account and webhook.
  exports: [PayosGateway, PaymentNotificationRegistry],
})
export class TopupModule {}
