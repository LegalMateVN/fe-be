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
  WalletTransactionType,
} from 'src/modules/wallet/enums/wallet.enums';
import { WalletModule } from 'src/modules/wallet/wallet.module';
import {
  LedgerMismatchError,
  WalletService,
} from 'src/modules/wallet/wallet.service';
import { DataSource, EntityManager } from 'typeorm';

// The wallet functions hiring with a voucher will call (V3,
// accountant-voucher.md § 0.3, B2, B5), written in V1 so they are tested
// before anyone uses them. Each test runs in a transaction that is rolled
// back, like wallet.e2e-spec.ts, so nothing is left in the database.
//
// The example throughout is § B2's: a 500.000đ service, 10% fee, a 50.000đ
// voucher — the client pays 450.000đ, the fund 50.000đ.
//
//   npm run test:e2e -- wallet-voucher
describe('WalletService with vouchers (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let wallets: WalletService;
  // Far above any real consultation id; refId is only a reference, no FK.
  let nextConsultationId = 2_100_000_000 + Math.floor(Math.random() * 1e7);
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
      name: 'Voucher Wallet Test',
      email: `voucher-wallet-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
    });
    const userId = identifiers[0].id as number;
    // Setup only (rolled back): real money only enters through the ledger.
    if (balance > 0) await manager.insert(Wallet, { userId, balance });
    return userId;
  }

  // Setup only (rolled back): the fund holding exactly `balance`.
  async function fundHolds(manager: EntityManager, balance: number) {
    await manager.update(
      Wallet,
      { code: SystemWalletCode.PROMOTION },
      { balance },
    );
  }

  const systemBalance = async (
    manager: EntityManager,
    code: SystemWalletCode,
  ) => (await manager.findOneByOrFail(Wallet, { code })).balance;

  const userWallet = async (manager: EntityManager, userId: number) => {
    const wallet = await manager.findOneBy(Wallet, { userId });
    return {
      balance: wallet?.balance ?? 0,
      pendingBalance: wallet?.pendingBalance ?? 0,
    };
  };

  // Hire with a 50.000đ voucher: the client's 450.000đ and the fund's
  // 50.000đ, both into ESCROW.
  async function hireWithVoucher(manager: EntityManager) {
    const consultationId = newConsultationId();
    const clientId = await createUser(manager, Role.USER, 1_000_000);
    const lawyerId = await createUser(manager, Role.LAWYER, 0);
    await fundHolds(manager, 200_000);
    await wallets.holdForConsultation(manager, {
      consultationId,
      userId: clientId,
      amount: 450_000,
    });
    expect(
      await wallets.holdVoucherSubsidy(manager, {
        consultationId,
        amount: 50_000,
      }),
    ).toBe(true);
    return { consultationId, clientId, lawyerId };
  }

  it('holds the full price in ESCROW: the client part and the fund part', async () => {
    await inRollback(async (manager) => {
      const escrowBefore = await systemBalance(
        manager,
        SystemWalletCode.ESCROW,
      );
      const { consultationId, clientId } = await hireWithVoucher(manager);

      expect((await userWallet(manager, clientId)).balance).toBe(550_000);
      expect(await systemBalance(manager, SystemWalletCode.PROMOTION)).toBe(
        150_000,
      );
      expect(await systemBalance(manager, SystemWalletCode.ESCROW)).toBe(
        escrowBefore + 500_000,
      );
      // Idempotent like every consultation step.
      expect(
        await wallets.holdVoucherSubsidy(manager, {
          consultationId,
          amount: 50_000,
        }),
      ).toBe(false);
      const subsidy = await manager.findOneByOrFail(WalletTransaction, {
        idempotencyKey: `consultation:${consultationId}:subsidy`,
        direction: TransactionDirection.CREDIT,
      });
      expect(subsidy.type).toBe(WalletTransactionType.VOUCHER_SUBSIDY);
    });
  });

  it('releases a voucher consultation exactly like any other', async () => {
    await inRollback(async (manager) => {
      const { consultationId, lawyerId } = await hireWithVoucher(manager);
      const revenueBefore = await systemBalance(
        manager,
        SystemWalletCode.PLATFORM_REVENUE,
      );

      await wallets.releaseConsultation(manager, {
        consultationId,
        lawyerUserId: lawyerId,
        lawyerEarning: 450_000,
        platformFee: 50_000,
      });
      await wallets.settleEarning(manager, {
        consultationId,
        lawyerUserId: lawyerId,
        amount: 450_000,
      });

      // The lawyer gets the full earning, the platform its full fee.
      expect((await userWallet(manager, lawyerId)).balance).toBe(450_000);
      expect(
        await systemBalance(manager, SystemWalletCode.PLATFORM_REVENUE),
      ).toBe(revenueBefore + 50_000);
    });
  });

  it('refuses to release what ESCROW does not hold for it', async () => {
    await inRollback(async (manager) => {
      const consultationId = newConsultationId();
      const clientId = await createUser(manager, Role.USER, 1_000_000);
      const lawyerId = await createUser(manager, Role.LAWYER, 0);
      // The client's part only: the fund's 50.000đ never came in.
      await wallets.holdForConsultation(manager, {
        consultationId,
        userId: clientId,
        amount: 450_000,
      });
      await expect(
        wallets.releaseConsultation(manager, {
          consultationId,
          lawyerUserId: lawyerId,
          lawyerEarning: 450_000,
          platformFee: 50_000,
        }),
      ).rejects.toThrow(LedgerMismatchError);
    });
  });

  it('refunds the client what they paid and the fund its subsidy', async () => {
    await inRollback(async (manager) => {
      const { consultationId, clientId } = await hireWithVoucher(manager);
      const escrowBefore = await systemBalance(
        manager,
        SystemWalletCode.ESCROW,
      );

      await wallets.refundConsultation(manager, {
        consultationId,
        userId: clientId,
        amount: 450_000,
        subsidy: 50_000,
      });

      expect((await userWallet(manager, clientId)).balance).toBe(1_000_000);
      expect(await systemBalance(manager, SystemWalletCode.PROMOTION)).toBe(
        200_000,
      );
      expect(await systemBalance(manager, SystemWalletCode.ESCROW)).toBe(
        escrowBefore - 500_000,
      );
    });
  });

  it('refuses a refund that would leave the subsidy stuck in ESCROW', async () => {
    await inRollback(async (manager) => {
      const { consultationId, clientId } = await hireWithVoucher(manager);
      await expect(
        wallets.refundConsultation(manager, {
          consultationId,
          userId: clientId,
          amount: 450_000,
        }),
      ).rejects.toThrow(LedgerMismatchError);
    });
  });

  it('splits a partial dispute refund between the client and the fund (§ B5)', async () => {
    await inRollback(async (manager) => {
      const { consultationId, clientId, lawyerId } =
        await hireWithVoucher(manager);
      await wallets.releaseConsultation(manager, {
        consultationId,
        lawyerUserId: lawyerId,
        lawyerEarning: 450_000,
        platformFee: 50_000,
      });
      const revenueBefore = await systemBalance(
        manager,
        SystemWalletCode.PLATFORM_REVENUE,
      );

      // 90.000đ of the 450.000đ paid: r = 0.2, so the fund gets 10.000đ.
      const split = await wallets.refundDisputedConsultation(manager, {
        consultationId,
        userId: clientId,
        lawyerUserId: lawyerId,
        amount: 90_000,
        lawyerEarning: 450_000,
        platformFee: 50_000,
        paidAmount: 450_000,
        discountAmount: 50_000,
      });

      expect(split.toClient).toBe(90_000);
      expect(split.toPromotion).toBe(10_000);
      expect((await userWallet(manager, clientId)).balance).toBe(640_000);
      expect(await systemBalance(manager, SystemWalletCode.PROMOTION)).toBe(
        160_000,
      );
      // 100.000đ came back 90/10: the lawyer keeps 360.000đ, settled now.
      expect(await userWallet(manager, lawyerId)).toEqual({
        balance: 360_000,
        pendingBalance: 0,
      });
      expect(
        await systemBalance(manager, SystemWalletCode.PLATFORM_REVENUE),
      ).toBe(revenueBefore - 10_000);
    });
  });

  it('never gives the client back more than they paid', async () => {
    await inRollback(async (manager) => {
      const { consultationId, clientId, lawyerId } =
        await hireWithVoucher(manager);
      await wallets.releaseConsultation(manager, {
        consultationId,
        lawyerUserId: lawyerId,
        lawyerEarning: 450_000,
        platformFee: 50_000,
      });
      await expect(
        wallets.refundDisputedConsultation(manager, {
          consultationId,
          userId: clientId,
          lawyerUserId: lawyerId,
          amount: 500_000,
          lawyerEarning: 450_000,
          platformFee: 50_000,
          paidAmount: 450_000,
          discountAmount: 50_000,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  it('refunds a dispute without a voucher exactly as before', async () => {
    await inRollback(async (manager) => {
      const consultationId = newConsultationId();
      const clientId = await createUser(manager, Role.USER, 500_000);
      const lawyerId = await createUser(manager, Role.LAWYER, 0);
      await wallets.holdForConsultation(manager, {
        consultationId,
        userId: clientId,
        amount: 500_000,
      });
      await wallets.releaseConsultation(manager, {
        consultationId,
        lawyerUserId: lawyerId,
        lawyerEarning: 450_000,
        platformFee: 50_000,
      });
      const split = await wallets.refundDisputedConsultation(manager, {
        consultationId,
        userId: clientId,
        lawyerUserId: lawyerId,
        amount: 200_000,
        lawyerEarning: 450_000,
        platformFee: 50_000,
      });
      expect(split).toMatchObject({
        fromLawyer: 180_000,
        fromPlatform: 20_000,
        settled: 270_000,
        toPromotion: 0,
      });
      expect((await userWallet(manager, clientId)).balance).toBe(200_000);
      // No row was written for the fund.
      expect(
        await manager.countBy(WalletTransaction, {
          refType: 'consultation',
          refId: consultationId,
          type: WalletTransactionType.VOUCHER_SUBSIDY_REFUND,
        }),
      ).toBe(0);
    });
  });

  it('refuses a subsidy the fund cannot pay, as a client-facing error', async () => {
    await inRollback(async (manager) => {
      await fundHolds(manager, 49_999);
      await expect(
        wallets.holdVoucherSubsidy(manager, {
          consultationId: newConsultationId(),
          amount: 50_000,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
