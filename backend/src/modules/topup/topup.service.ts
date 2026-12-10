import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'crypto';
import { Paginated, PageOptionsDto, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { DataSource, LessThan, Repository } from 'typeorm';
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { WalletService } from '../wallet/wallet.service';
import { CreateTopupDto } from './dto/topup.dto';
import { TopupOrder } from './entities/topup-order.entity';
import {
  PaymentProvider,
  PROVIDER_LABEL,
  TopupClient,
  TopupStatus,
} from './enums/topup.enums';
import {
  GatewayError,
  GatewayPaymentState,
  PAYMENT_GATEWAYS,
  PaymentGateway,
} from './gateways/payment-gateway';
import { PaymentNotificationRegistry } from './payment-notification.registry';
import {
  toTopupOrderResponse,
  TopupOrderResponse,
  TopupProviderOption,
} from './topup.mapper';

const MINUTE_MS = 60_000;
// The reconcile job leaves orders alone for this long after creation — the
// user is most likely still on the gateway's page.
const RECONCILE_AFTER_MS = 2 * MINUTE_MS;
const RECONCILE_BATCH = 100;
// Matches the scheme the mobile app registers (mobile/android, mobile/ios).
const DEFAULT_APP_RETURN_URL = 'legalmate://topup-result';

// Wallet top-ups through a payment gateway (phase2-data-model.md §3.3, §6).
//
// A gateway's webhook / IPN only says "look at order X"; what actually
// happened is always read back from the gateway (sync), the same way when
// the user lands back on the result page and in the reconcile job. So a
// missed notification — e.g. the backend on localhost, unreachable from the
// internet — only delays the confirmation, it never loses a payment.
@Injectable()
export class TopupService {
  private readonly logger = new Logger(TopupService.name);
  private readonly gateways: Map<PaymentProvider, PaymentGateway>;
  private isReconciling = false;

  constructor(
    @InjectRepository(TopupOrder)
    private readonly orderRepository: Repository<TopupOrder>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @Inject(PAYMENT_GATEWAYS) gateways: PaymentGateway[],
    private readonly walletService: WalletService,
    private readonly notificationService: NotificationService,
    private readonly configService: ConfigService,
    private readonly otherPayments: PaymentNotificationRegistry,
  ) {
    this.gateways = new Map(gateways.map((g) => [g.provider, g]));
  }

  getProviders(): TopupProviderOption[] {
    return [...this.gateways.values()].map((gateway) => ({
      provider: gateway.provider,
      enabled: gateway.isConfigured(),
      sandbox: gateway.isSandbox(),
    }));
  }

  async create(
    userId: number,
    dto: CreateTopupDto,
  ): Promise<TopupOrderResponse> {
    const gateway = this.gateways.get(dto.provider);
    if (!gateway?.isConfigured()) {
      throw new BadRequestException(t('topup.providerUnavailable'));
    }

    const order = await this.orderRepository.save(
      this.orderRepository.create({
        orderCode: newOrderCode(),
        provider: dto.provider,
        userId,
        amount: dto.amount,
        expiresAt: new Date(
          Date.now() + gateway.linkLifetimeMinutes * MINUTE_MS,
        ),
      }),
    );

    try {
      const payment = await gateway.createPayment({
        orderCode: order.orderCode,
        amount: order.amount,
        returnUrl: this.resultUrl(order.orderCode, dto.client),
        expiresAt: order.expiresAt,
      });
      order.checkoutUrl = payment.checkoutUrl;
      order.providerPayload = payment.payload;
    } catch (error) {
      this.logger.error(`Top-up ${order.orderCode}: ${String(error)}`);
      order.status = TopupStatus.FAILED;
      await this.orderRepository.save(order);
      throw new BadGatewayException(t('topup.gatewayError'));
    }
    await this.orderRepository.save(order);
    this.logger.log(
      `Top-up ${order.orderCode} created: user id=${userId}, ${order.amount} via ${order.provider}`,
    );
    return toTopupOrderResponse(order);
  }

  async findAllForUser(
    userId: number,
    pageOptions: PageOptionsDto,
  ): Promise<Paginated<TopupOrderResponse>> {
    const qb = this.orderRepository
      .createQueryBuilder('order')
      .where('order.userId = :userId', { userId })
      .orderBy('order.createdAt', 'DESC')
      .addOrderBy('order.id', 'DESC');
    const { items, meta } = await paginate(qb, pageOptions);
    return { items: items.map(toTopupOrderResponse), meta };
  }

  // The result page polls this after the gateway sends the user back; a
  // pending order is checked with the gateway first.
  async findOneForUser(
    userId: number,
    orderCode: number,
  ): Promise<TopupOrderResponse> {
    const order = await this.orderRepository.findOneBy({ orderCode, userId });
    if (!order) throw new NotFoundException(t('topup.notFound'));
    const synced =
      order.status === TopupStatus.PENDING ? await this.sync(order) : order;
    return toTopupOrderResponse(synced);
  }

  // The user gives up on a pending order (MoMo's own "Quay về" doesn't bring
  // them back). The gateway is asked first — a payment that already went
  // through stays paid — and the link is cancelled where the gateway allows
  // it. MoMo can't cancel an unpaid link: if the user still pays on a page
  // left open, the payment is credited anyway (paid wins, see apply).
  async cancelForUser(
    userId: number,
    orderCode: number,
  ): Promise<TopupOrderResponse> {
    const order = await this.orderRepository.findOneBy({ orderCode, userId });
    if (!order) throw new NotFoundException(t('topup.notFound'));
    if (order.status !== TopupStatus.PENDING) {
      return toTopupOrderResponse(order);
    }
    const synced = await this.sync(order);
    if (synced.status !== TopupStatus.PENDING) {
      return toTopupOrderResponse(synced);
    }

    const cancelled = await this.dataSource.transaction(async (manager) => {
      const locked = await manager
        .createQueryBuilder(TopupOrder, 'order')
        .setLock('pessimistic_write')
        .where('order.id = :id', { id: order.id })
        .getOneOrFail();
      if (locked.status !== TopupStatus.PENDING) return locked;
      locked.status = TopupStatus.CANCELLED;
      return manager.save(locked);
    });
    if (cancelled.status === TopupStatus.CANCELLED) {
      await this.gateways.get(order.provider)?.cancelPayment(order);
      this.logger.log(`Top-up ${order.orderCode} cancelled by the user`);
    }
    return toTopupOrderResponse(cancelled);
  }

  // A webhook / IPN. Returns false when it isn't genuinely from the gateway.
  async handleNotification(
    provider: PaymentProvider,
    body: unknown,
  ): Promise<boolean> {
    const gateway = this.gateways.get(provider);
    const orderCode = gateway ? await gateway.verifyNotification(body) : null;
    if (orderCode === null) {
      this.logger.warn(`Rejected a ${provider} notification`);
      return false;
    }
    const order = await this.orderRepository.findOneBy({ orderCode, provider });
    if (!order) {
      // A payment link of another kind (the promotion fund), or PayOS's
      // test call when the webhook URL is registered.
      if (!(await this.otherPayments.dispatch(provider, orderCode))) {
        this.logger.log(
          `${provider} notification for unknown order ${orderCode}`,
        );
      }
      return true;
    }
    if (order.status !== TopupStatus.PAID) await this.sync(order);
    return true;
  }

  // Safety net for missed notifications and abandoned payments.
  @Cron(CronExpression.EVERY_5_MINUTES)
  async reconcilePending(): Promise<void> {
    if (this.isReconciling) return;
    this.isReconciling = true;
    try {
      const orders = await this.orderRepository.find({
        where: {
          status: TopupStatus.PENDING,
          createdAt: LessThan(new Date(Date.now() - RECONCILE_AFTER_MS)),
        },
        order: { createdAt: 'ASC' },
        take: RECONCILE_BATCH,
      });
      for (const order of orders) await this.sync(order);
    } catch (error) {
      this.logger.error(`Top-up reconcile run failed: ${String(error)}`);
    } finally {
      this.isReconciling = false;
    }
  }

  // Asks the gateway about the order and applies the answer. A gateway that
  // can't answer leaves it pending — until the link can no longer be paid.
  private async sync(order: TopupOrder): Promise<TopupOrder> {
    const gateway = this.gateways.get(order.provider);
    let state: GatewayPaymentState | null = null;
    if (gateway?.isConfigured()) {
      try {
        state = await gateway.queryPayment(order);
      } catch (error) {
        if (!(error instanceof GatewayError)) throw error;
        this.logger.warn(`Top-up ${order.orderCode}: ${error.message}`);
      }
    }
    return this.apply(order.id, state, gateway);
  }

  // Under a row lock, so the result page, a notification and the reconcile
  // job can race on one order and the wallet is still credited once.
  private async apply(
    orderId: number,
    state: GatewayPaymentState | null,
    gateway: PaymentGateway | undefined,
  ): Promise<TopupOrder> {
    let expiredLink = false;
    const order = await this.dataSource.transaction(async (manager) => {
      const locked = await manager
        .createQueryBuilder(TopupOrder, 'order')
        .setLock('pessimistic_write')
        .where('order.id = :orderId', { orderId })
        .getOneOrFail();
      if (locked.status === TopupStatus.PAID) return locked;

      if (state?.status === TopupStatus.PAID) {
        locked.providerPayload = state.payload;
        if (state.paidAmount !== locked.amount) {
          // Never credit an amount the order didn't ask for; support settles
          // it from providerPayload.
          this.logger.error(
            `Top-up ${locked.orderCode}: gateway paid ${state.paidAmount}, order is ${locked.amount}`,
          );
          locked.status = TopupStatus.FAILED;
          return manager.save(locked);
        }
        locked.status = TopupStatus.PAID;
        locked.paidAt = new Date();
        locked.providerTransactionId = state.transactionId;
        await manager.save(locked);
        await this.walletService.creditTopup(manager, {
          topupOrderId: locked.id,
          userId: locked.userId,
          amount: locked.amount,
          note: PROVIDER_LABEL[locked.provider],
        });
        await this.notificationService.create(
          locked.userId,
          NotificationType.TOPUP_SUCCEEDED,
          { amount: locked.amount, provider: PROVIDER_LABEL[locked.provider] },
          manager,
        );
        this.logger.log(`Top-up ${locked.orderCode} paid: ${locked.amount}`);
        return locked;
      }

      // Only a pending order moves to an end state; an end state never
      // moves back (except to paid, above).
      if (locked.status !== TopupStatus.PENDING) return locked;
      if (state && state.status !== TopupStatus.PENDING) {
        locked.status = state.status;
        locked.providerPayload = state.payload;
        return manager.save(locked);
      }
      if (locked.expiresAt.getTime() < Date.now()) {
        locked.status = TopupStatus.EXPIRED;
        expiredLink = true;
        return manager.save(locked);
      }
      return locked;
    });
    if (expiredLink) await gateway?.cancelPayment(order);
    return order;
  }

  // The web's result page, or for the app its own scheme
  // (legalmate://topup-result/:orderCode by default): the app's in-app
  // browser closes on that URL and the app shows the same result.
  private resultUrl(orderCode: number, client?: TopupClient): string {
    if (client === TopupClient.APP) {
      const app = (
        this.configService.get<string>('APP_TOPUP_RETURN_URL')?.trim() ||
        DEFAULT_APP_RETURN_URL
      ).replace(/\/$/, '');
      return `${app}/${orderCode}`;
    }
    const frontend = this.configService
      .getOrThrow<string>('FRONTEND_URL')
      .replace(/\/$/, '');
    return `${frontend}/wallet/topups/${orderCode}`;
  }
}

// Unique enough to never repeat (ms timestamp + 3 random digits; the column
// is unique anyway), inside both PayOS's integer and JS's safe range.
function newOrderCode(): number {
  return Date.now() * 1000 + randomInt(1000);
}
