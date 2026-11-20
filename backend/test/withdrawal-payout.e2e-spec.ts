import { BadRequestException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { Role } from 'src/global/globalEnum';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from 'src/modules/wallet/entities/wallet.entity';
import { WalletTransactionType } from 'src/modules/wallet/enums/wallet.enums';
import { WalletService } from 'src/modules/wallet/wallet.service';
import { BankAccountService } from 'src/modules/withdrawal/bank-account.service';
import { BankAccount } from 'src/modules/withdrawal/entities/bank-account.entity';
import { WithdrawalRequest } from 'src/modules/withdrawal/entities/withdrawal-request.entity';
import { WithdrawalStatus } from 'src/modules/withdrawal/enums/withdrawal.enums';
import {
  PAYOUT_GATEWAY,
  PayoutUnknownError,
  PayoutUnsentError,
} from 'src/modules/withdrawal/gateways/payout-gateway';
import { WithdrawalModule } from 'src/modules/withdrawal/withdrawal.module';
import { WithdrawalService } from 'src/modules/withdrawal/withdrawal.service';
import { DataSource, In } from 'typeorm';
import {
  failedState,
  paidState,
  pendingState,
  ScriptedPayoutGateway,
} from './scripted-payout-gateway';
import { snapshotSystemWallets, SystemWalletSnapshot } from './system-wallets';

const AMOUNT = 300_000;

// Paying a withdrawal out through PayOS (phase2-data-model.md §3.3, "Chi
// hộ tự động") against the real database, with the provider scripted so no
// real money moves.
//
// The rule every test here is about: the money stays in ESCROW until PayOS
// says the transfer arrived, and a payout is never sent twice for the same
// request.
//
//   npm run test:e2e -- withdrawal-payout
describe('WithdrawalService payouts (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let systemWallets: SystemWalletSnapshot;
  let withdrawals: WithdrawalService;
  let bankAccounts: BankAccountService;
  let wallets: WalletService;
  const gateway = new ScriptedPayoutGateway();
  const userIds: number[] = [];
  let adminId: number;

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
        WithdrawalModule,
      ],
    })
      .overrideProvider(PAYOUT_GATEWAY)
      .useValue(gateway)
      .compile();
    dataSource = moduleRef.get(DataSource);
    systemWallets = await snapshotSystemWallets(dataSource);
    withdrawals = moduleRef.get(WithdrawalService);
    bankAccounts = moduleRef.get(BankAccountService);
    wallets = moduleRef.get(WalletService);
    adminId = await newUser(Role.ADMIN);
  });

  beforeEach(() => {
    gateway.configured = true;
    gateway.balance = 10_000_000;
    gateway.sendResult = pendingState();
    gateway.states.clear();
    gateway.sent.length = 0;
  });

  afterAll(async () => {
    await dataSource.transaction(async (manager) => {
      const requests = await manager.findBy(WithdrawalRequest, {
        userId: In(userIds),
      });
      await manager.delete(WalletTransaction, {
        refType: 'withdrawal',
        refId: In(requests.map((request) => request.id)),
      });
      await manager.delete(WithdrawalRequest, { userId: In(userIds) });
      await manager.delete(BankAccount, { userId: In(userIds) });
      await manager.delete(Notification, { userId: In(userIds) });
      const owned = await manager.findBy(Wallet, { userId: In(userIds) });
      await manager.delete(WalletTransaction, {
        walletId: In(owned.map((wallet) => wallet.id)),
      });
      await manager.delete(Wallet, { userId: In(userIds) });
      await manager.delete(User, { id: In(userIds) });
    });
    await systemWallets.restore();
    await moduleRef.close();
  });

  async function newUser(role: Role = Role.USER): Promise<number> {
    const { identifiers } = await dataSource.manager.insert(User, {
      name: 'Payout Test',
      email: `payout-test-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
    });
    const userId = identifiers[0].id as number;
    userIds.push(userId);
    return userId;
  }

  // A funded owner with a bank account, and a request waiting in the queue.
  async function newRequest(bankCode = 'VCB') {
    const userId = await newUser();
    await wallets.adjust(userId, adminId, {
      amount: 1_000_000,
      note: 'Nạp tiền thử nghiệm',
    });
    const account = await bankAccounts.create(userId, {
      bankCode,
      bankName: 'Ngân hàng thử nghiệm',
      accountNumber: '1012345678',
      accountHolderName: 'NGUYEN VAN A',
    });
    const request = await withdrawals.create(userId, {
      bankAccountId: account.id,
      amount: AMOUNT,
    });
    return { userId, id: request.id };
  }

  const load = (id: number) =>
    dataSource.manager.findOneByOrFail(WithdrawalRequest, { id });

  const balance = async (userId: number) =>
    (await dataSource.manager.findOneBy(Wallet, { userId }))?.balance ?? 0;

  const payoutRows = (id: number) =>
    dataSource.manager.findBy(WalletTransaction, {
      refType: 'withdrawal',
      refId: id,
      type: WalletTransactionType.WITHDRAWAL_PAYOUT,
    });

  // Oldest first, so `.at(-1)` is the newest: earlier tests leave notices
  // of the same type, and without an order Postgres may return any of them
  // last.
  const adminNotices = (type: NotificationType) =>
    dataSource.manager.find(Notification, {
      where: { userId: adminId, type },
      order: { id: 'ASC' },
    });

  const paidNotices = (userId: number) =>
    dataSource.manager.findBy(Notification, {
      userId,
      type: NotificationType.WITHDRAWAL_PAID,
    });

  it('sends the order but keeps the money held until PayOS confirms', async () => {
    const { userId, id } = await newRequest();
    const held = await balance(userId);

    const sent = await withdrawals.sendPayout(id, adminId);
    expect(sent.status).toBe(WithdrawalStatus.PROCESSING);

    const request = await load(id);
    expect(request.payoutIdempotencyKey).not.toBeNull();
    expect(request.payoutSentAt).not.toBeNull();
    expect(gateway.sent).toHaveLength(1);
    expect(gateway.sent[0]).toMatchObject({
      referenceId: `LMW${id}`,
      amount: AMOUNT,
      // The six-digit BIN, not our short code.
      bankBin: '970436',
      accountNumber: '1012345678',
    });
    // Nothing has moved: the money is still in ESCROW and nobody was told
    // they were paid.
    expect(await balance(userId)).toBe(held);
    expect(await payoutRows(id)).toHaveLength(0);
    expect(await paidNotices(userId)).toHaveLength(0);
  });

  it('pays it out once PayOS reports the transfer arrived', async () => {
    const { userId, id } = await newRequest();
    await withdrawals.sendPayout(id, adminId);
    gateway.states.set(`LMW${id}`, paidState('FT999'));

    await withdrawals.reconcilePayouts();

    const request = await load(id);
    expect(request.status).toBe(WithdrawalStatus.PAID);
    expect(request.payoutReference).toBe('FT999');
    expect(request.payoutState).toBe('SUCCEEDED');
    expect(request.processedAt).not.toBeNull();
    expect(await payoutRows(id)).toHaveLength(1);
    const notices = await paidNotices(userId);
    expect(notices).toHaveLength(1);
    expect(notices[0].data).toMatchObject({
      amount: AMOUNT,
      reference: 'FT999',
    });
  });

  it('settles it immediately when the send itself comes back paid', async () => {
    const { id } = await newRequest();
    gateway.sendResult = paidState('FT111');

    const sent = await withdrawals.sendPayout(id, adminId);
    expect(sent.status).toBe(WithdrawalStatus.PAID);
    expect(await payoutRows(id)).toHaveLength(1);
  });

  it('puts a refused order straight back in the queue, money untouched', async () => {
    const { userId, id } = await newRequest();
    const held = await balance(userId);
    gateway.sendResult = new PayoutUnsentError('Số tài khoản không hợp lệ');

    const answered = await withdrawals.sendPayout(id, adminId);

    expect(answered.status).toBe(WithdrawalStatus.PENDING);
    expect(answered.payoutError).toBe('Số tài khoản không hợp lệ');
    expect(await balance(userId)).toBe(held);
    expect(await payoutRows(id)).toHaveLength(0);
  });

  it('leaves an uncertain send to the reconcile pass rather than guessing', async () => {
    const { id } = await newRequest();
    gateway.sendResult = new PayoutUnknownError('timeout');

    const answered = await withdrawals.sendPayout(id, adminId);
    // Not "failed": PayOS may have taken it, and paying twice is the one
    // thing that must never happen.
    expect(answered.status).toBe(WithdrawalStatus.PROCESSING);

    gateway.states.set(`LMW${id}`, paidState('FT222'));
    await withdrawals.reconcilePayouts();
    expect((await load(id)).status).toBe(WithdrawalStatus.PAID);
  });

  it('reuses the same idempotency key when an order is sent again', async () => {
    const { id } = await newRequest();
    gateway.sendResult = new PayoutUnsentError('tạm thời');
    await withdrawals.sendPayout(id, adminId);
    const first = (await load(id)).payoutIdempotencyKey;

    gateway.sendResult = pendingState();
    await withdrawals.sendPayout(id, adminId);

    expect((await load(id)).payoutIdempotencyKey).toBe(first);
    expect(gateway.sent.map((order) => order.idempotencyKey)).toEqual([
      first,
      first,
    ]);
  });

  it('returns a failed payout to the queue with its reason, money still held', async () => {
    const { userId, id } = await newRequest();
    const held = await balance(userId);
    await withdrawals.sendPayout(id, adminId);
    gateway.states.set(`LMW${id}`, failedState('Tài khoản đóng'));

    await withdrawals.reconcilePayouts();

    const request = await load(id);
    expect(request.status).toBe(WithdrawalStatus.PENDING);
    expect(request.payoutError).toBe('Tài khoản đóng');
    expect(request.payoutState).toBe('FAILED');
    expect(await balance(userId)).toBe(held);
    expect(await payoutRows(id)).toHaveLength(0);
    // The admins have to know: the request is back in their queue.
    const notices = await adminNotices(
      NotificationType.WITHDRAWAL_PAYOUT_FAILED,
    );
    expect(notices.at(-1)!.data).toMatchObject({
      withdrawalId: id,
      reason: 'Tài khoản đóng',
    });
  });

  it('waits out the grace period before calling a payout unsent', async () => {
    const { id } = await newRequest();
    await withdrawals.sendPayout(id, adminId);
    // PayOS has no record of it. Just sent, so it may simply not be listed
    // yet — sending a second one here would risk paying twice.
    gateway.states.set(`LMW${id}`, null);
    await withdrawals.reconcilePayouts();
    expect((await load(id)).status).toBe(WithdrawalStatus.PROCESSING);

    await dataSource.manager.update(WithdrawalRequest, id, {
      payoutSentAt: new Date(Date.now() - 10 * 60_000),
    });
    await withdrawals.reconcilePayouts();
    expect((await load(id)).status).toBe(WithdrawalStatus.PENDING);
  });

  it('refuses a bank it has no BIN for, so it is transferred by hand', async () => {
    const { id } = await newRequest('NOPE');
    await expect(withdrawals.sendPayout(id, adminId)).rejects.toThrow(
      BadRequestException,
    );
    expect((await load(id)).status).toBe(WithdrawalStatus.PENDING);
    expect(gateway.sent).toHaveLength(0);
  });

  it('refuses to send more than the PayOS wallet holds', async () => {
    const { id } = await newRequest();
    gateway.balance = AMOUNT - 1;
    await expect(withdrawals.sendPayout(id, adminId)).rejects.toThrow(
      BadRequestException,
    );
    expect((await load(id)).status).toBe(WithdrawalStatus.PENDING);
    expect(gateway.sent).toHaveLength(0);
  });

  it('will not send a request that is no longer waiting', async () => {
    const { id } = await newRequest();
    await withdrawals.sendPayout(id, adminId);
    // Already out at PayOS: a second press must not send a second order.
    await expect(withdrawals.sendPayout(id, adminId)).rejects.toThrow(
      BadRequestException,
    );
    expect(gateway.sent).toHaveLength(1);
  });

  it('pays out only once when the answer arrives twice', async () => {
    const { userId, id } = await newRequest();
    await withdrawals.sendPayout(id, adminId);
    gateway.states.set(`LMW${id}`, paidState('FT333'));

    await withdrawals.reconcilePayouts();
    await withdrawals.reconcilePayouts();

    expect(await payoutRows(id)).toHaveLength(1);
    expect(await paidNotices(userId)).toHaveLength(1);
  });

  it('stays out of the way when payouts are not configured', async () => {
    gateway.configured = false;
    const { id } = await newRequest();
    expect(withdrawals.payoutsAvailable()).toBe(false);
    await expect(withdrawals.sendPayout(id, adminId)).rejects.toThrow(
      BadRequestException,
    );
    await withdrawals.reconcilePayouts();
    expect(gateway.sent).toHaveLength(0);
  });
});
