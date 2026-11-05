import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { Role } from 'src/global/globalEnum';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { PlatformSettingsService } from 'src/modules/platform-settings/platform-settings.service';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from 'src/modules/wallet/entities/wallet.entity';
import { WalletTransactionType } from 'src/modules/wallet/enums/wallet.enums';
import { WalletService } from 'src/modules/wallet/wallet.service';
import { BankAccountService } from 'src/modules/withdrawal/bank-account.service';
import { BankAccount } from 'src/modules/withdrawal/entities/bank-account.entity';
import { WithdrawalRequest } from 'src/modules/withdrawal/entities/withdrawal-request.entity';
import { WithdrawalStatus } from 'src/modules/withdrawal/enums/withdrawal.enums';
import { WithdrawalModule } from 'src/modules/withdrawal/withdrawal.module';
import { WithdrawalService } from 'src/modules/withdrawal/withdrawal.service';
import { DataSource, In } from 'typeorm';
import { snapshotSystemWallets, SystemWalletSnapshot } from './system-wallets';

// WithdrawalService against the real database (phase2-data-model.md §3.3,
// §6): the money has to leave the balance the moment a request is made,
// come back in full when it is refused or cancelled, and leave for good
// when it is paid — exactly once, however many callers race. a similar system's admin
// refund does the money and the status in two steps and its own TODO
// admits a double refund is possible; "pays the same request twice" and
// "rejects an already paid request" below are that case.
//
//   npm run test:e2e -- withdrawal
describe('WithdrawalService (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let systemWallets: SystemWalletSnapshot;
  let withdrawals: WithdrawalService;
  let bankAccounts: BankAccountService;
  let wallets: WalletService;
  let settings: PlatformSettingsService;
  const userIds: number[] = [];
  let adminId: number;
  let limits: { minWithdrawalAmount: number; dailyWithdrawalLimit: number };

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
    }).compile();
    dataSource = moduleRef.get(DataSource);
    systemWallets = await snapshotSystemWallets(dataSource);
    withdrawals = moduleRef.get(WithdrawalService);
    bankAccounts = moduleRef.get(BankAccountService);
    wallets = moduleRef.get(WalletService);
    settings = moduleRef.get(PlatformSettingsService);
    limits = await settings.get();
    adminId = await newUser(Role.ADMIN);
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
      // The adjustments that funded the test wallets.
      const wallets = await manager.findBy(Wallet, { userId: In(userIds) });
      await manager.delete(WalletTransaction, {
        walletId: In(wallets.map((wallet) => wallet.id)),
      });
      await manager.delete(Wallet, { userId: In(userIds) });
      await manager.delete(User, { id: In(userIds) });
    });
    await systemWallets.restore();
    await moduleRef.close();
  });

  async function newUser(role: Role = Role.USER): Promise<number> {
    const { identifiers } = await dataSource.manager.insert(User, {
      name: 'Withdrawal Test',
      email: `withdrawal-test-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
    });
    const userId = identifiers[0].id as number;
    userIds.push(userId);
    return userId;
  }

  // A funded owner with a bank account, ready to withdraw.
  async function newOwner(funds = 1_000_000) {
    const userId = await newUser();
    await wallets.adjust(userId, adminId, {
      amount: funds,
      note: 'Nạp tiền thử nghiệm',
    });
    const account = await bankAccounts.create(userId, {
      bankCode: 'VCB',
      bankName: 'Ngân hàng TMCP Ngoại thương Việt Nam',
      accountNumber: '1012345678',
      // Already in capitals: the DTO's @Transform only runs through the
      // ValidationPipe, and these tests call the service directly.
      accountHolderName: 'NGUYEN VAN A',
    });
    return { userId, bankAccountId: account.id };
  }

  const balance = async (userId: number) =>
    (await dataSource.manager.findOneBy(Wallet, { userId }))?.balance ?? 0;

  const rowsFor = (withdrawalId: number) =>
    dataSource.manager.findBy(WalletTransaction, {
      refType: 'withdrawal',
      refId: withdrawalId,
    });

  const notificationsFor = (userId: number) =>
    dataSource.manager.findBy(Notification, { userId });

  // The payout queue is a screen nobody watches by itself, so a waiting
  // request only exists for an admin if the bell says so.
  it('tells the admins a request is waiting for them', async () => {
    const requestedNotices = async () =>
      (await notificationsFor(adminId)).filter(
        (notice) => notice.type === NotificationType.WITHDRAWAL_REQUESTED,
      );
    const { userId, bankAccountId } = await newOwner();
    const before = (await requestedNotices()).length;

    const request = await withdrawals.create(userId, {
      bankAccountId,
      amount: 300_000,
    });

    const after = await requestedNotices();
    expect(after).toHaveLength(before + 1);
    expect(after.at(-1)!.data).toMatchObject({
      withdrawalId: request.id,
      amount: 300_000,
    });
  });

  it('holds the money as soon as the request is made', async () => {
    const { userId, bankAccountId } = await newOwner();
    const request = await withdrawals.create(userId, {
      bankAccountId,
      amount: 300_000,
    });

    expect(request).toMatchObject({
      status: WithdrawalStatus.PENDING,
      amount: 300_000,
      feeAmount: 0,
      bankSnapshot: { accountHolderName: 'NGUYEN VAN A', bankCode: 'VCB' },
    });
    expect(await balance(userId)).toBe(700_000);
    const rows = await rowsFor(request.id);
    expect(rows).toHaveLength(2); // owner debit + ESCROW credit
    expect(
      rows.every((row) => row.type === WalletTransactionType.WITHDRAWAL_HOLD),
    ).toBe(true);
  });

  it('refuses more than the wallet holds and leaves no request behind', async () => {
    const { userId, bankAccountId } = await newOwner(100_000);
    await expect(
      withdrawals.create(userId, { bankAccountId, amount: 500_000 }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(await balance(userId)).toBe(100_000);
    expect(
      await dataSource.manager.countBy(WithdrawalRequest, { userId }),
    ).toBe(0);
  });

  it('refuses an amount below the minimum', async () => {
    const { userId, bankAccountId } = await newOwner();
    await expect(
      withdrawals.create(userId, {
        bankAccountId,
        amount: limits.minWithdrawalAmount - 1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("refuses someone else's bank account", async () => {
    const { bankAccountId } = await newOwner();
    const { userId } = await newOwner();
    await expect(
      withdrawals.create(userId, { bankAccountId, amount: 200_000 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('counts the day against the daily limit, and frees it again on a refusal', async () => {
    const { userId, bankAccountId } = await newOwner(
      limits.dailyWithdrawalLimit * 2,
    );
    const first = await withdrawals.create(userId, {
      bankAccountId,
      amount: limits.dailyWithdrawalLimit,
    });
    expect((await withdrawals.getOptions(userId)).remainingToday).toBe(0);

    await expect(
      withdrawals.create(userId, {
        bankAccountId,
        amount: limits.minWithdrawalAmount,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Rejected money is back in the wallet, so it no longer counts.
    await withdrawals.reject(first.id, adminId, { adminNote: 'Sai thông tin' });
    expect((await withdrawals.getOptions(userId)).remainingToday).toBe(
      limits.dailyWithdrawalLimit,
    );
    await expect(
      withdrawals.create(userId, {
        bankAccountId,
        amount: limits.minWithdrawalAmount,
      }),
    ).resolves.toMatchObject({ status: WithdrawalStatus.PENDING });
  });

  it('gives the money back when an admin rejects it, and tells the owner', async () => {
    const { userId, bankAccountId } = await newOwner();
    const request = await withdrawals.create(userId, {
      bankAccountId,
      amount: 300_000,
    });

    const rejected = await withdrawals.reject(request.id, adminId, {
      adminNote: 'Tên chủ tài khoản không khớp',
    });
    expect(rejected).toMatchObject({
      status: WithdrawalStatus.REJECTED,
      adminNote: 'Tên chủ tài khoản không khớp',
      userId,
    });
    expect(rejected.processedAt).not.toBeNull();
    expect(await balance(userId)).toBe(1_000_000);
    expect(await notificationsFor(userId)).toMatchObject([
      { type: NotificationType.WITHDRAWAL_REJECTED },
    ]);
  });

  it('takes the money out of the system when an admin pays it', async () => {
    const { userId, bankAccountId } = await newOwner();
    const request = await withdrawals.create(userId, {
      bankAccountId,
      amount: 300_000,
    });

    const paid = await withdrawals.pay(request.id, adminId, {
      payoutReference: 'FT26102600123456',
    });
    expect(paid).toMatchObject({
      status: WithdrawalStatus.PAID,
      payoutReference: 'FT26102600123456',
    });
    // Paid out: the hold is not given back.
    expect(await balance(userId)).toBe(700_000);
    const payout = (await rowsFor(request.id)).filter(
      (row) => row.type === WalletTransactionType.WITHDRAWAL_PAYOUT,
    );
    // One row only — the receiving side is the bank, outside the system.
    expect(payout).toHaveLength(1);
    expect(payout[0].amount).toBe(300_000);
    expect(payout[0].createdById).toBe(adminId);
    expect(await notificationsFor(userId)).toMatchObject([
      { type: NotificationType.WITHDRAWAL_PAID },
    ]);
  });

  it('lets the owner cancel while it is still waiting', async () => {
    const { userId, bankAccountId } = await newOwner();
    const request = await withdrawals.create(userId, {
      bankAccountId,
      amount: 300_000,
    });

    const cancelled = await withdrawals.cancel(userId, request.id);
    expect(cancelled.status).toBe(WithdrawalStatus.CANCELLED);
    expect(await balance(userId)).toBe(1_000_000);
    // Cancelling is not a reason to notify the owner of their own doing.
    expect(await notificationsFor(userId)).toHaveLength(0);
  });

  it("won't let someone cancel another owner's request", async () => {
    const { userId, bankAccountId } = await newOwner();
    const other = await newOwner();
    const request = await withdrawals.create(userId, {
      bankAccountId,
      amount: 300_000,
    });

    await expect(
      withdrawals.cancel(other.userId, request.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(await balance(userId)).toBe(700_000);
  });

  it('pays the same request only once', async () => {
    const { userId, bankAccountId } = await newOwner();
    const request = await withdrawals.create(userId, {
      bankAccountId,
      amount: 300_000,
    });
    await withdrawals.pay(request.id, adminId, { payoutReference: 'FT-1' });

    await expect(
      withdrawals.pay(request.id, adminId, { payoutReference: 'FT-2' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(await balance(userId)).toBe(700_000);
    expect(
      (await rowsFor(request.id)).filter(
        (row) => row.type === WalletTransactionType.WITHDRAWAL_PAYOUT,
      ),
    ).toHaveLength(1);
  });

  it('refuses to refund a request that was already paid', async () => {
    const { userId, bankAccountId } = await newOwner();
    const request = await withdrawals.create(userId, {
      bankAccountId,
      amount: 300_000,
    });
    await withdrawals.pay(request.id, adminId, { payoutReference: 'FT-3' });

    for (const refund of [
      () => withdrawals.reject(request.id, adminId, { adminNote: 'Nhầm' }),
      () => withdrawals.cancel(userId, request.id),
    ]) {
      await expect(refund()).rejects.toBeInstanceOf(BadRequestException);
    }
    // The money stayed out; no refund row was written.
    expect(await balance(userId)).toBe(700_000);
    expect(
      (await rowsFor(request.id)).filter(
        (row) => row.type === WalletTransactionType.WITHDRAWAL_REFUND,
      ),
    ).toHaveLength(0);
  });

  it('settles only one of two callers acting on the same request at once', async () => {
    const { userId, bankAccountId } = await newOwner();
    const request = await withdrawals.create(userId, {
      bankAccountId,
      amount: 300_000,
    });

    const results = await Promise.allSettled([
      withdrawals.pay(request.id, adminId, { payoutReference: 'FT-4' }),
      withdrawals.reject(request.id, adminId, { adminNote: 'Trùng lệnh' }),
      withdrawals.cancel(userId, request.id),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);

    const settled = await dataSource.manager.findOneByOrFail(
      WithdrawalRequest,
      { id: request.id },
    );
    const rows = await rowsFor(request.id);
    const paidOut = rows.some(
      (row) => row.type === WalletTransactionType.WITHDRAWAL_PAYOUT,
    );
    const refunded = rows.some(
      (row) => row.type === WalletTransactionType.WITHDRAWAL_REFUND,
    );
    // Whichever won, the money moved exactly one way.
    expect(paidOut).toBe(settled.status === WithdrawalStatus.PAID);
    expect(refunded).toBe(settled.status !== WithdrawalStatus.PAID);
    expect(await balance(userId)).toBe(
      settled.status === WithdrawalStatus.PAID ? 700_000 : 1_000_000,
    );
  });

  it('keeps a bank account while a request to it is waiting', async () => {
    const { userId, bankAccountId } = await newOwner();
    const request = await withdrawals.create(userId, {
      bankAccountId,
      amount: 300_000,
    });

    await expect(
      bankAccounts.remove(userId, bankAccountId),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Once it is settled the account can go, and the request keeps the
    // details it was made with.
    await withdrawals.cancel(userId, request.id);
    await bankAccounts.remove(userId, bankAccountId);
    expect(await bankAccounts.findAllForUser(userId)).toHaveLength(0);
    const kept = await dataSource.manager.findOneByOrFail(WithdrawalRequest, {
      id: request.id,
    });
    expect(kept.bankSnapshot.accountNumber).toBe('1012345678');
  });

  it('keeps one default bank account per owner', async () => {
    const { userId, bankAccountId } = await newOwner();
    // The first one saved is the default.
    expect((await bankAccounts.findAllForUser(userId))[0].isDefault).toBe(true);

    const second = await bankAccounts.create(userId, {
      bankCode: 'TCB',
      bankName: 'Ngân hàng TMCP Kỹ Thương Việt Nam',
      accountNumber: '19001234567',
      accountHolderName: 'NGUYEN VAN A',
      isDefault: true,
    });
    const accounts = await bankAccounts.findAllForUser(userId);
    expect(accounts.filter((account) => account.isDefault)).toMatchObject([
      { id: second.id },
    ]);
    expect(accounts.find((a) => a.id === bankAccountId)?.isDefault).toBe(false);
  });

  it('refuses the same bank account twice', async () => {
    const { userId } = await newOwner();
    await expect(
      bankAccounts.create(userId, {
        bankCode: 'VCB',
        bankName: 'Ngân hàng TMCP Ngoại thương Việt Nam',
        accountNumber: '1012345678',
        accountHolderName: 'NGUYEN VAN A',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
