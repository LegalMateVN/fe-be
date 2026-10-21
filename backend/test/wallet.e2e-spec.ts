import { BadRequestException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { Role } from 'src/global/globalEnum';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from 'src/modules/wallet/entities/wallet.entity';
import {
  SystemWalletCode,
  TransactionDirection,
} from 'src/modules/wallet/enums/wallet.enums';
import { WalletModule } from 'src/modules/wallet/wallet.module';
import {
  LedgerMismatchError,
  WalletService,
} from 'src/modules/wallet/wallet.service';
import { DataSource, EntityManager, In } from 'typeorm';

// WalletService against the real database (the local stack's Postgres, from
// backend/.env, migrations applied). The flow tests run inside a transaction
// that is rolled back; the concurrency tests need real parallel transactions,
// so they commit and clean up after themselves.
//
//   npm run test:e2e -- wallet
describe('WalletService (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let wallets: WalletService;
  // Far above any real consultation id; refId is only a reference, no FK.
  let nextConsultationId = 2_000_000_000 + Math.floor(Math.random() * 1e8);
  const newConsultationId = () => nextConsultationId++;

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
        WalletModule,
      ],
    }).compile();
    dataSource = moduleRef.get(DataSource);
    wallets = moduleRef.get(WalletService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  async function inRollback(fn: (manager: EntityManager) => Promise<void>) {
    const runner = dataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await fn(runner.manager);
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  }

  async function createUser(
    manager: EntityManager,
    role: Role.USER | Role.LAWYER,
    balance: number,
  ): Promise<number> {
    const { identifiers } = await manager.insert(User, {
      name: 'Wallet Test',
      email: `wallet-test-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
    });
    const userId = identifiers[0].id as number;
    // Setup only: real money only ever enters through the ledger.
    if (balance > 0) await manager.insert(Wallet, { userId, balance });
    return userId;
  }

  async function balances(manager: EntityManager, userId: number) {
    const wallet = await manager.findOneBy(Wallet, { userId });
    return {
      balance: wallet?.balance ?? 0,
      pendingBalance: wallet?.pendingBalance ?? 0,
    };
  }

  async function systemBalance(manager: EntityManager, code: SystemWalletCode) {
    const wallet = await manager.findOneByOrFail(Wallet, { code });
    return wallet.balance;
  }

  it('moves a price through ESCROW to the lawyer and the platform: hold → release → settle', async () => {
    await inRollback(async (manager) => {
      const userId = await createUser(manager, Role.USER, 1_000_000);
      const lawyerUserId = await createUser(manager, Role.LAWYER, 0);
      const consultationId = newConsultationId();
      const escrow = await systemBalance(manager, SystemWalletCode.ESCROW);
      const revenue = await systemBalance(
        manager,
        SystemWalletCode.PLATFORM_REVENUE,
      );

      const payment = { consultationId, userId, amount: 500_000 };
      expect(await wallets.holdForConsultation(manager, payment)).toBe(true);
      expect(await wallets.holdForConsultation(manager, payment)).toBe(false);
      expect(await balances(manager, userId)).toEqual({
        balance: 500_000,
        pendingBalance: 0,
      });
      expect(await systemBalance(manager, SystemWalletCode.ESCROW)).toBe(
        escrow + 500_000,
      );

      const release = {
        consultationId,
        lawyerUserId,
        lawyerEarning: 450_000,
        platformFee: 50_000,
      };
      expect(await wallets.releaseConsultation(manager, release)).toBe(true);
      expect(await wallets.releaseConsultation(manager, release)).toBe(false);
      expect(await balances(manager, lawyerUserId)).toEqual({
        balance: 0,
        pendingBalance: 450_000,
      });
      expect(await systemBalance(manager, SystemWalletCode.ESCROW)).toBe(
        escrow,
      );
      expect(
        await systemBalance(manager, SystemWalletCode.PLATFORM_REVENUE),
      ).toBe(revenue + 50_000);

      // Released money can't also go back to the user from ESCROW.
      await expect(
        wallets.refundConsultation(manager, payment),
      ).rejects.toBeInstanceOf(LedgerMismatchError);

      const settlement = { consultationId, lawyerUserId, amount: 450_000 };
      expect(await wallets.settleEarning(manager, settlement)).toBe(true);
      expect(await wallets.settleEarning(manager, settlement)).toBe(false);
      expect(await balances(manager, lawyerUserId)).toEqual({
        balance: 450_000,
        pendingBalance: 0,
      });

      // Every transfer is a debit + credit pair with the bucket balances.
      const rows = await manager.find(WalletTransaction, {
        where: { refType: 'consultation', refId: consultationId },
        order: { id: 'ASC' },
      });
      expect(
        rows.map((row) => [row.idempotencyKey.split(':')[2], row.direction]),
      ).toEqual([
        ['hold', 'debit'],
        ['hold', 'credit'],
        ['release', 'debit'],
        ['release', 'credit'],
        ['fee', 'debit'],
        ['fee', 'credit'],
        ['settle', 'debit'],
        ['settle', 'credit'],
      ]);
      const userHold = rows[0];
      expect([userHold.balanceBefore, userHold.balanceAfter]).toEqual([
        1_000_000, 500_000,
      ]);
    });
  });

  it('refunds a held consultation, which can then no longer be released', async () => {
    await inRollback(async (manager) => {
      const userId = await createUser(manager, Role.USER, 300_000);
      const lawyerUserId = await createUser(manager, Role.LAWYER, 0);
      const consultationId = newConsultationId();
      const payment = { consultationId, userId, amount: 300_000 };

      await wallets.holdForConsultation(manager, payment);
      expect(await wallets.refundConsultation(manager, payment)).toBe(true);
      expect(await wallets.refundConsultation(manager, payment)).toBe(false);
      expect(await balances(manager, userId)).toEqual({
        balance: 300_000,
        pendingBalance: 0,
      });
      await expect(
        wallets.releaseConsultation(manager, {
          consultationId,
          lawyerUserId,
          lawyerEarning: 270_000,
          platformFee: 30_000,
        }),
      ).rejects.toBeInstanceOf(LedgerMismatchError);
    });
  });

  it('refuses a hold the user cannot afford and moves nothing', async () => {
    await inRollback(async (manager) => {
      const userId = await createUser(manager, Role.USER, 100_000);
      const consultationId = newConsultationId();
      await expect(
        wallets.holdForConsultation(manager, {
          consultationId,
          userId,
          amount: 100_001,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(await balances(manager, userId)).toEqual({
        balance: 100_000,
        pendingBalance: 0,
      });
      expect(
        await manager.countBy(WalletTransaction, { refId: consultationId }),
      ).toBe(0);
    });
  });

  it('refuses steps that do not match what the ledger holds', async () => {
    await inRollback(async (manager) => {
      const userId = await createUser(manager, Role.USER, 500_000);
      const lawyerUserId = await createUser(manager, Role.LAWYER, 0);
      const consultationId = newConsultationId();
      const payment = { consultationId, userId, amount: 200_000 };

      // Nothing held yet.
      await expect(
        wallets.refundConsultation(manager, payment),
      ).rejects.toBeInstanceOf(LedgerMismatchError);

      await wallets.holdForConsultation(manager, payment);
      // A refund of another amount, a release that doesn't add up, a settle
      // before any release.
      await expect(
        wallets.refundConsultation(manager, { ...payment, amount: 150_000 }),
      ).rejects.toBeInstanceOf(LedgerMismatchError);
      await expect(
        wallets.releaseConsultation(manager, {
          consultationId,
          lawyerUserId,
          lawyerEarning: 200_000,
          platformFee: 20_000,
        }),
      ).rejects.toBeInstanceOf(LedgerMismatchError);
      await expect(
        wallets.settleEarning(manager, {
          consultationId,
          lawyerUserId,
          amount: 180_000,
        }),
      ).rejects.toBeInstanceOf(LedgerMismatchError);
    });
  });

  it('moves nothing for a free consultation', async () => {
    await inRollback(async (manager) => {
      const userId = await createUser(manager, Role.USER, 0);
      const lawyerUserId = await createUser(manager, Role.LAWYER, 0);
      const consultationId = newConsultationId();
      expect(
        await wallets.holdForConsultation(manager, {
          consultationId,
          userId,
          amount: 0,
        }),
      ).toBe(false);
      expect(
        await wallets.releaseConsultation(manager, {
          consultationId,
          lawyerUserId,
          lawyerEarning: 0,
          platformFee: 0,
        }),
      ).toBe(false);
      expect(
        await manager.countBy(WalletTransaction, { refId: consultationId }),
      ).toBe(0);
    });
  });

  describe('concurrency (committed, then cleaned up)', () => {
    const userIds: number[] = [];
    const consultationIds: number[] = [];

    afterAll(async () => {
      await dataSource.transaction(async (manager) => {
        // Refund whatever is still held so ESCROW ends where it started,
        // then drop every row the tests wrote.
        for (const consultationId of consultationIds) {
          const hold = await manager.findOneBy(WalletTransaction, {
            idempotencyKey: `consultation:${consultationId}:hold`,
            direction: TransactionDirection.CREDIT,
          });
          const debit = await manager.findOneBy(WalletTransaction, {
            idempotencyKey: `consultation:${consultationId}:hold`,
            direction: TransactionDirection.DEBIT,
          });
          if (hold && debit) {
            const owner = await manager.findOneByOrFail(Wallet, {
              id: debit.walletId,
            });
            await wallets.refundConsultation(manager, {
              consultationId,
              userId: owner.userId!,
              amount: hold.amount,
            });
          }
        }
        await manager.delete(WalletTransaction, {
          refType: 'consultation',
          refId: In(consultationIds),
        });
        await manager.delete(Wallet, { userId: In(userIds) });
        await manager.delete(User, { id: In(userIds) });
      });
    });

    async function committedUser(balance: number): Promise<number> {
      const userId = await dataSource.transaction((manager) =>
        createUser(manager, Role.USER, balance),
      );
      userIds.push(userId);
      return userId;
    }

    it('never lets parallel holds overspend a wallet', async () => {
      const userId = await committedUser(500_000);
      const ids = Array.from({ length: 5 }, newConsultationId);
      consultationIds.push(...ids);

      const results = await Promise.allSettled(
        ids.map((consultationId) =>
          dataSource.transaction((manager) =>
            wallets.holdForConsultation(manager, {
              consultationId,
              userId,
              amount: 200_000,
            }),
          ),
        ),
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled');
      const refused = results.filter(
        (r) =>
          r.status === 'rejected' && r.reason instanceof BadRequestException,
      );
      expect(succeeded).toHaveLength(2);
      expect(refused).toHaveLength(3);
      expect(await balances(dataSource.manager, userId)).toEqual({
        balance: 100_000,
        pendingBalance: 0,
      });
    });

    it('applies the same hold only once when it races itself', async () => {
      const userId = await committedUser(1_000_000);
      const consultationId = newConsultationId();
      consultationIds.push(consultationId);

      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          dataSource.transaction((manager) =>
            wallets.holdForConsultation(manager, {
              consultationId,
              userId,
              amount: 100_000,
            }),
          ),
        ),
      );
      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await balances(dataSource.manager, userId)).toEqual({
        balance: 900_000,
        pendingBalance: 0,
      });
    });
  });
});
