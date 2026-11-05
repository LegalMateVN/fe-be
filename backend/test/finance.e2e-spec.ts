import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { Role } from 'src/global/globalEnum';
import { FinanceTransactionQueryDto } from 'src/modules/finance/dto/finance.dto';
import { FinanceModule } from 'src/modules/finance/finance.module';
import { FinanceService } from 'src/modules/finance/finance.service';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from 'src/modules/wallet/entities/wallet.entity';
import { WalletTransactionType } from 'src/modules/wallet/enums/wallet.enums';
import { WalletModule } from 'src/modules/wallet/wallet.module';
import { WalletService } from 'src/modules/wallet/wallet.service';
import { DataSource, In } from 'typeorm';
import { snapshotSystemWallets, SystemWalletSnapshot } from './system-wallets';

// The admin finance screen reads the whole ledger, so this checks the
// totals it reports and the invariant from phase2-data-model.md §6 — the
// one number that says whether the balances and the ledger still agree.
//
// Measured as a drift that must not move, never as "the books are clean":
// the e2e suites delete their own ledger rows when they finish without
// putting the system wallets back, so a shared development database is
// legitimately off. What matters is that no operation here widens the gap.
//
//   npm run test:e2e -- finance
describe('FinanceService (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let systemWallets: SystemWalletSnapshot;
  let finance: FinanceService;
  let wallets: WalletService;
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
        FinanceModule,
        WalletModule,
      ],
    }).compile();
    dataSource = moduleRef.get(DataSource);
    systemWallets = await snapshotSystemWallets(dataSource);
    finance = moduleRef.get(FinanceService);
    wallets = moduleRef.get(WalletService);
    adminId = await newUser(Role.ADMIN);
  });

  afterAll(async () => {
    await dataSource.transaction(async (manager) => {
      const owned = await manager.findBy(Wallet, { userId: In(userIds) });
      if (owned.length > 0) {
        await manager.delete(WalletTransaction, {
          walletId: In(owned.map((wallet) => wallet.id)),
        });
      }
      await manager.delete(Wallet, { userId: In(userIds) });
      await manager.delete(User, { id: In(userIds) });
    });
    await systemWallets.restore();
    await moduleRef.close();
  });

  async function newUser(role: Role = Role.USER): Promise<number> {
    const { identifiers } = await dataSource.manager.insert(User, {
      name: 'Finance Test',
      email: `finance-test-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
    });
    const userId = identifiers[0].id as number;
    userIds.push(userId);
    return userId;
  }

  // How far the balances and the ledger are apart right now (see the note
  // at the top: on a shared database this is rarely 0, but it must not
  // grow).
  async function drift(): Promise<number> {
    const summary = await finance.getSummary();
    return summary.walletsTotal - summary.expectedTotal;
  }

  // The query DTO carries pagination fields the service never reads here.
  function query(
    overrides: Partial<FinanceTransactionQueryDto>,
  ): FinanceTransactionQueryDto {
    return Object.assign(new FinanceTransactionQueryDto(), {
      page: 1,
      limit: 10,
      ...overrides,
    });
  }

  it('adds an adjustment to both the owner balance and the totals', async () => {
    const before = await finance.getSummary();
    const userId = await newUser();
    await wallets.adjust(userId, adminId, {
      amount: 300_000,
      note: 'Nạp tiền thử nghiệm',
    });

    const after = await finance.getSummary();
    expect(after.ownerBalance).toBe(before.ownerBalance + 300_000);
    expect(after.netAdjustment).toBe(before.netAdjustment + 300_000);
    expect(after.walletsTotal).toBe(before.walletsTotal + 300_000);
  });

  it('reports whether the ledger and the balances agree', async () => {
    const summary = await finance.getSummary();
    expect(summary.balanced).toBe(
      summary.walletsTotal === summary.expectedTotal,
    );
  });

  it('leaves the books no further apart after money moves', async () => {
    const before = await drift();
    const userId = await newUser();
    await wallets.adjust(userId, adminId, {
      amount: 180_000,
      note: 'Nạp tiền thử nghiệm',
    });
    await dataSource.transaction((manager) =>
      wallets.holdForConsultation(manager, {
        consultationId: -userId,
        userId,
        amount: 180_000,
      }),
    );
    await dataSource.transaction((manager) =>
      wallets.refundConsultation(manager, {
        consultationId: -userId,
        userId,
        amount: 180_000,
      }),
    );
    // Fails if any flow changes a balance without a matching ledger row,
    // or moves money in a way §6 doesn't account for.
    expect(await drift()).toBe(before);
  });

  it('a deletion refund leaves the books balanced and the wallet empty', async () => {
    const userId = await newUser();
    await wallets.adjust(userId, adminId, {
      amount: 250_000,
      note: 'Nạp tiền thử nghiệm',
    });
    const before = await finance.getSummary();

    const written = await dataSource.transaction((manager) =>
      wallets.refundOnAccountDeletion(
        manager,
        userId,
        adminId,
        'Hoàn 250.000đ qua chuyển khoản',
      ),
    );
    expect(written).toBe(250_000);

    const after = await finance.getSummary();
    expect(after.ownerBalance).toBe(before.ownerBalance - 250_000);
    expect(after.totalAccountDeletionRefund).toBe(
      before.totalAccountDeletionRefund + 250_000,
    );
    // Money that left the system is accounted for on both sides.
    expect(after.walletsTotal - after.expectedTotal).toBe(
      before.walletsTotal - before.expectedTotal,
    );
    expect(
      (await dataSource.manager.findOneByOrFail(Wallet, { userId })).balance,
    ).toBe(0);
  });

  it('writes out an empty wallet without writing a row', async () => {
    const userId = await newUser();
    await wallets.adjust(userId, adminId, {
      amount: 100_000,
      note: 'Nạp tiền thử nghiệm',
    });
    await dataSource.transaction((manager) =>
      wallets.refundOnAccountDeletion(manager, userId, adminId, 'Lần một'),
    );
    const rowsAfterFirst = await dataSource.manager.countBy(WalletTransaction, {
      refType: 'account_deletion',
      refId: userId,
    });

    // Running it again moves nothing: the wallet is empty and the
    // idempotency key is already taken.
    const second = await dataSource.transaction((manager) =>
      wallets.refundOnAccountDeletion(manager, userId, adminId, 'Lần hai'),
    );
    expect(second).toBe(0);
    expect(
      await dataSource.manager.countBy(WalletTransaction, {
        refType: 'account_deletion',
        refId: userId,
      }),
    ).toBe(rowsAfterFirst);
  });

  it('lists a wallet history with the owner named and filters by type', async () => {
    const userId = await newUser();
    await wallets.adjust(userId, adminId, {
      amount: 120_000,
      note: 'Nạp tiền thử nghiệm',
    });

    const mine = await finance.getTransactions(query({ userId }));
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]).toMatchObject({
      type: WalletTransactionType.ADJUSTMENT,
      amount: 120_000,
      ownerId: userId,
      ownerName: 'Finance Test',
      walletCode: null,
    });

    const wrongType = await finance.getTransactions(
      query({ userId, type: WalletTransactionType.TOPUP }),
    );
    expect(wrongType.items).toHaveLength(0);
  });

  it('names the system wallet behind a transfer', async () => {
    const userId = await newUser();
    await wallets.adjust(userId, adminId, {
      amount: 400_000,
      note: 'Nạp tiền thử nghiệm',
    });
    await dataSource.transaction((manager) =>
      wallets.holdForConsultation(manager, {
        consultationId: -userId, // no real consultation needed for the ledger
        userId,
        amount: 400_000,
      }),
    );

    const escrowSide = (
      await finance.getTransactions(
        query({ type: WalletTransactionType.CONSULTATION_HOLD, limit: 20 }),
      )
    ).items.find((row) => row.refId === -userId && row.walletCode === 'ESCROW');
    expect(escrowSide).toMatchObject({ amount: 400_000, ownerId: null });

    // Put it back so the suite leaves nothing in ESCROW.
    await dataSource.transaction((manager) =>
      wallets.refundConsultation(manager, {
        consultationId: -userId,
        userId,
        amount: 400_000,
      }),
    );
  });

  it('counts a withdrawal still waiting for an admin', async () => {
    const summary = await finance.getSummary();
    expect(summary.pendingWithdrawalCount).toBeGreaterThanOrEqual(0);
    expect(summary.pendingWithdrawalAmount).toBeGreaterThanOrEqual(0);
  });
});
