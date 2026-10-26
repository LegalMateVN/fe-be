import { BadGatewayException, BadRequestException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { Role } from 'src/global/globalEnum';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { TopupOrder } from 'src/modules/topup/entities/topup-order.entity';
import {
  PaymentProvider,
  TopupStatus,
} from 'src/modules/topup/enums/topup.enums';
import {
  CreatedPayment,
  GatewayError,
  GatewayOrder,
  GatewayPaymentState,
  PAYMENT_GATEWAYS,
  PaymentGateway,
} from 'src/modules/topup/gateways/payment-gateway';
import { TopupModule } from 'src/modules/topup/topup.module';
import { TopupService } from 'src/modules/topup/topup.service';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from 'src/modules/wallet/entities/wallet.entity';
import { DataSource, In } from 'typeorm';

// TopupService against the real database with a scripted gateway, so every
// branch — paid, races, a wrong amount, a late payment, expiry, a gateway
// that can't answer, forged notifications — is exercised without depending
// on PayOS / MoMo. (The real MoMo sandbox flow is covered by the API script.)
//
//   npm run test:e2e -- topup
class ScriptedGateway implements PaymentGateway {
  readonly provider = PaymentProvider.PAYOS;
  readonly linkLifetimeMinutes = 15;
  configured = true;
  failCreate = false;
  // What queryPayment answers per orderCode; an Error is thrown instead.
  states = new Map<number, Partial<GatewayPaymentState> | Error>();
  cancelled: number[] = [];

  isConfigured() {
    return this.configured;
  }

  isSandbox() {
    return false;
  }

  createPayment(order: GatewayOrder): Promise<CreatedPayment> {
    if (this.failCreate) return Promise.reject(new GatewayError('down'));
    return Promise.resolve({
      checkoutUrl: `https://gateway.test/pay/${order.orderCode}`,
      payload: {},
    });
  }

  queryPayment(order: GatewayOrder): Promise<GatewayPaymentState> {
    const state = this.states.get(order.orderCode) ?? {};
    if (state instanceof Error) return Promise.reject(state);
    return Promise.resolve({
      status: TopupStatus.PENDING,
      paidAmount: order.amount,
      transactionId: null,
      payload: { scripted: true },
      ...state,
    });
  }

  verifyNotification(body: unknown): Promise<number | null> {
    const { orderCode, sig } = body as { orderCode: number; sig: string };
    return Promise.resolve(sig === 'genuine' ? orderCode : null);
  }

  cancelPayment(order: GatewayOrder): Promise<void> {
    this.cancelled.push(order.orderCode);
    return Promise.resolve();
  }
}

describe('TopupService (database, scripted gateway)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let topups: TopupService;
  const gateway = new ScriptedGateway();
  const userIds: number[] = [];

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
        TypeOrmModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (config: ConfigService) => ({
            type: 'postgres',
            host: config.getOrThrow<string>('DB_HOST'),
            port: Number(config.getOrThrow<string>('DB_PORT')),
            username: config.getOrThrow<string>('DB_USERNAME'),
            password: config.getOrThrow<string>('DB_PASSWORD'),
            database: config.getOrThrow<string>('DB_NAME'),
            entities: [join(__dirname, '../src/**/*.entity.ts')],
          }),
        }),
        TopupModule,
      ],
    })
      .overrideProvider(PAYMENT_GATEWAYS)
      .useValue([gateway])
      .compile();
    dataSource = moduleRef.get(DataSource);
    topups = moduleRef.get(TopupService);
  });

  afterAll(async () => {
    await dataSource.transaction(async (manager) => {
      const orders = await manager.findBy(TopupOrder, { userId: In(userIds) });
      await manager.delete(WalletTransaction, {
        refType: 'topup_order',
        refId: In(orders.map((order) => order.id)),
      });
      await manager.delete(TopupOrder, { userId: In(userIds) });
      await manager.delete(Notification, { userId: In(userIds) });
      await manager.delete(Wallet, { userId: In(userIds) });
      await manager.delete(User, { id: In(userIds) });
    });
    await moduleRef.close();
  });

  beforeEach(() => {
    gateway.configured = true;
    gateway.failCreate = false;
  });

  async function newUser(): Promise<number> {
    const { identifiers } = await dataSource.manager.insert(User, {
      name: 'Topup Test',
      email: `topup-test-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role: Role.USER,
    });
    const userId = identifiers[0].id as number;
    userIds.push(userId);
    return userId;
  }

  const balance = async (userId: number) =>
    (await dataSource.manager.findOneBy(Wallet, { userId }))?.balance ?? 0;

  const ledgerRows = (userId: number) =>
    dataSource.manager
      .createQueryBuilder(WalletTransaction, 'row')
      .innerJoin('row.wallet', 'wallet')
      .where('wallet.userId = :userId', { userId })
      .getMany();

  async function topUp(userId: number, amount = 200_000) {
    return topups.create(userId, { provider: PaymentProvider.PAYOS, amount });
  }

  it('credits the wallet once when the gateway reports the payment', async () => {
    const userId = await newUser();
    const order = await topUp(userId);
    expect(order).toMatchObject({
      status: TopupStatus.PENDING,
      checkoutUrl: `https://gateway.test/pay/${order.orderCode}`,
    });
    expect(await balance(userId)).toBe(0);

    // Still pending at the gateway.
    expect((await topups.findOneForUser(userId, order.orderCode)).status).toBe(
      TopupStatus.PENDING,
    );

    gateway.states.set(order.orderCode, {
      status: TopupStatus.PAID,
      transactionId: 'FT123',
    });
    const paid = await topups.findOneForUser(userId, order.orderCode);
    expect(paid.status).toBe(TopupStatus.PAID);
    expect(paid.checkoutUrl).toBeNull();
    // Again, and through a notification: still one credit.
    await topups.findOneForUser(userId, order.orderCode);
    expect(
      await topups.handleNotification(PaymentProvider.PAYOS, {
        orderCode: order.orderCode,
        sig: 'genuine',
      }),
    ).toBe(true);

    expect(await balance(userId)).toBe(200_000);
    const rows = await ledgerRows(userId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      type: 'topup',
      direction: 'credit',
      amount: 200_000,
      note: 'PayOS',
    });
    const stored = await dataSource.manager.findOneByOrFail(TopupOrder, {
      orderCode: order.orderCode,
    });
    expect(stored.providerTransactionId).toBe('FT123');
    expect(stored.paidAt).not.toBeNull();
    expect(
      await dataSource.manager.countBy(Notification, {
        userId,
        type: NotificationType.TOPUP_SUCCEEDED,
      }),
    ).toBe(1);
  });

  it('credits once when the result page, a notification and the job race', async () => {
    const userId = await newUser();
    const order = await topUp(userId, 300_000);
    gateway.states.set(order.orderCode, { status: TopupStatus.PAID });

    await Promise.all([
      ...Array.from({ length: 4 }, () =>
        topups.findOneForUser(userId, order.orderCode),
      ),
      topups.handleNotification(PaymentProvider.PAYOS, {
        orderCode: order.orderCode,
        sig: 'genuine',
      }),
    ]);
    expect(await balance(userId)).toBe(300_000);
    expect(await ledgerRows(userId)).toHaveLength(1);
  });

  it('never credits an amount the order did not ask for', async () => {
    const userId = await newUser();
    const order = await topUp(userId, 100_000);
    gateway.states.set(order.orderCode, {
      status: TopupStatus.PAID,
      paidAmount: 90_000,
    });
    expect((await topups.findOneForUser(userId, order.orderCode)).status).toBe(
      TopupStatus.FAILED,
    );
    expect(await balance(userId)).toBe(0);
  });

  it('still credits a payment that arrives after the order was cancelled', async () => {
    const userId = await newUser();
    const order = await topUp(userId, 50_000);
    gateway.states.set(order.orderCode, { status: TopupStatus.CANCELLED });
    expect((await topups.findOneForUser(userId, order.orderCode)).status).toBe(
      TopupStatus.CANCELLED,
    );

    gateway.states.set(order.orderCode, { status: TopupStatus.PAID });
    await topups.handleNotification(PaymentProvider.PAYOS, {
      orderCode: order.orderCode,
      sig: 'genuine',
    });
    const stored = await dataSource.manager.findOneByOrFail(TopupOrder, {
      orderCode: order.orderCode,
    });
    expect(stored.status).toBe(TopupStatus.PAID);
    expect(await balance(userId)).toBe(50_000);
  });

  it('expires an order the gateway no longer accepts, and cancels its link', async () => {
    const userId = await newUser();
    const stillPending = await topUp(userId);
    const unreachable = await topUp(userId);
    await dataSource.manager.update(
      TopupOrder,
      { orderCode: In([stillPending.orderCode, unreachable.orderCode]) },
      { expiresAt: new Date(Date.now() - 60_000) },
    );
    gateway.states.set(unreachable.orderCode, new GatewayError('gateway down'));

    expect(
      (await topups.findOneForUser(userId, stillPending.orderCode)).status,
    ).toBe(TopupStatus.EXPIRED);
    expect(
      (await topups.findOneForUser(userId, unreachable.orderCode)).status,
    ).toBe(TopupStatus.EXPIRED);
    expect(gateway.cancelled).toEqual(
      expect.arrayContaining([stillPending.orderCode, unreachable.orderCode]),
    );
    expect(await balance(userId)).toBe(0);
  });

  it('keeps an order pending while the gateway is down but the link is still payable', async () => {
    const userId = await newUser();
    const order = await topUp(userId);
    gateway.states.set(order.orderCode, new GatewayError('timeout'));
    expect((await topups.findOneForUser(userId, order.orderCode)).status).toBe(
      TopupStatus.PENDING,
    );
  });

  it('reconciles pending orders in the background job', async () => {
    const userId = await newUser();
    const order = await topUp(userId, 70_000);
    // Old enough for the job.
    await dataSource.manager.update(
      TopupOrder,
      { orderCode: order.orderCode },
      { createdAt: new Date(Date.now() - 10 * 60_000) },
    );
    gateway.states.set(order.orderCode, { status: TopupStatus.PAID });
    await topups.reconcilePending();
    expect(await balance(userId)).toBe(70_000);
  });

  it('rejects forged notifications and ignores unknown orders', async () => {
    const userId = await newUser();
    const order = await topUp(userId);
    gateway.states.set(order.orderCode, { status: TopupStatus.PAID });
    expect(
      await topups.handleNotification(PaymentProvider.PAYOS, {
        orderCode: order.orderCode,
        sig: 'forged',
      }),
    ).toBe(false);
    expect(await balance(userId)).toBe(0);
    expect(
      await topups.handleNotification(PaymentProvider.PAYOS, {
        orderCode: 123,
        sig: 'genuine',
      }),
    ).toBe(true);
  });

  it('refuses an unconfigured gateway and records a gateway that fails to create', async () => {
    const userId = await newUser();
    gateway.configured = false;
    await expect(topUp(userId)).rejects.toBeInstanceOf(BadRequestException);

    gateway.configured = true;
    gateway.failCreate = true;
    await expect(topUp(userId)).rejects.toBeInstanceOf(BadGatewayException);
    const orders = await dataSource.manager.findBy(TopupOrder, { userId });
    expect(orders.map((order) => order.status)).toEqual([TopupStatus.FAILED]);
  });

  it('cancels a pending order at the user’s request, and its link at the gateway', async () => {
    const userId = await newUser();
    const order = await topUp(userId);
    const cancelled = await topups.cancelForUser(userId, order.orderCode);
    expect(cancelled.status).toBe(TopupStatus.CANCELLED);
    expect(cancelled.checkoutUrl).toBeNull();
    expect(gateway.cancelled).toContain(order.orderCode);
    // Again: nothing changes.
    expect((await topups.cancelForUser(userId, order.orderCode)).status).toBe(
      TopupStatus.CANCELLED,
    );
    // Paid anyway on a page left open at the gateway: still credited.
    gateway.states.set(order.orderCode, { status: TopupStatus.PAID });
    await topups.handleNotification(PaymentProvider.PAYOS, {
      orderCode: order.orderCode,
      sig: 'genuine',
    });
    expect(await balance(userId)).toBe(200_000);
  });

  it('does not cancel an order the gateway already reports as paid', async () => {
    const userId = await newUser();
    const order = await topUp(userId, 80_000);
    gateway.states.set(order.orderCode, { status: TopupStatus.PAID });
    expect((await topups.cancelForUser(userId, order.orderCode)).status).toBe(
      TopupStatus.PAID,
    );
    expect(await balance(userId)).toBe(80_000);
  });

  it("does not show one user's order to another", async () => {
    const owner = await newUser();
    const stranger = await newUser();
    const order = await topUp(owner);
    await expect(
      topups.findOneForUser(stranger, order.orderCode),
    ).rejects.toThrow();
  });
});
