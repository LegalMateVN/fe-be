import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { SortOrder } from 'src/common/pagination';
import { runWithRequestOrigin } from 'src/common/request-context';
import { Role } from 'src/global/globalEnum';
import {
  AuditLogService,
  SYSTEM_ACTOR,
} from 'src/modules/audit-log/audit-log.service';
import { AuditLogQueryDto } from 'src/modules/audit-log/dto/audit-log.dto';
import { AuditLog } from 'src/modules/audit-log/entities/audit-log.entity';
import {
  AuditAction,
  AuditActorRole,
  AuditTargetType,
} from 'src/modules/audit-log/enums/audit-log.enums';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from 'src/modules/wallet/entities/wallet.entity';
import { WalletService } from 'src/modules/wallet/wallet.service';
import { BankAccountService } from 'src/modules/withdrawal/bank-account.service';
import { BankAccount } from 'src/modules/withdrawal/entities/bank-account.entity';
import { PayoutBatch } from 'src/modules/withdrawal/entities/payout-batch.entity';
import { WithdrawalRequest } from 'src/modules/withdrawal/entities/withdrawal-request.entity';
import {
  PAYOUT_GATEWAY,
  PayoutUnsentError,
} from 'src/modules/withdrawal/gateways/payout-gateway';
import { PayoutBatchService } from 'src/modules/withdrawal/payout-batch.service';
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

// pdfmake is ESM inside node_modules, which this jest config doesn't
// transform; the statement's content is covered by its own unit test.
jest.mock('src/modules/withdrawal/payout-statement-pdf', () => ({
  ...jest.requireActual<object>('src/modules/withdrawal/payout-statement-pdf'),
  renderPayoutStatementPdf: () => Promise.resolve(Buffer.from('%PDF-test')),
}));

const AMOUNT = 250_000;

// The audit log (accountant-voucher.md § A3, K2) against the real database:
// rows can only be added (migration 070's trigger), a row commits or rolls
// back with its action, and the money actions that exist today each leave
// the line the withdrawal timeline is built from. PayOS is scripted, so no
// real money moves.
//
// Rows written here stay behind on purpose: the table cannot be cleaned.
// Every assertion is scoped to the rows this run made.
//
//   npm run test:e2e -- audit-log
describe('AuditLogService (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let systemWallets: SystemWalletSnapshot;
  let auditLog: AuditLogService;
  let withdrawals: WithdrawalService;
  let batches: PayoutBatchService;
  let bankAccounts: BankAccountService;
  let wallets: WalletService;
  const gateway = new ScriptedPayoutGateway();
  const userIds: number[] = [];
  let accountantId: number;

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
    auditLog = moduleRef.get(AuditLogService);
    withdrawals = moduleRef.get(WithdrawalService);
    batches = moduleRef.get(PayoutBatchService);
    bankAccounts = moduleRef.get(BankAccountService);
    wallets = moduleRef.get(WalletService);
    accountantId = await newUser(Role.ACCOUNTANT);
  });

  beforeEach(() => {
    gateway.configured = true;
    gateway.balance = 10_000_000;
    gateway.sendResult = pendingState();
    gateway.sendResults.clear();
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
      await manager.delete(PayoutBatch, { createdById: accountantId });
      await manager.delete(BankAccount, { userId: In(userIds) });
      await manager.delete(Notification, { userId: In(userIds) });
      const owned = await manager.findBy(Wallet, { userId: In(userIds) });
      await manager.delete(WalletTransaction, {
        walletId: In(owned.map((wallet) => wallet.id)),
      });
      await manager.delete(Wallet, { userId: In(userIds) });
      // No foreign key from AuditLogs, so the test users can still go.
      await manager.delete(User, { id: In(userIds) });
    });
    await systemWallets.restore();
    await moduleRef.close();
  });

  async function newUser(role: Role = Role.USER): Promise<number> {
    const { identifiers } = await dataSource.manager.insert(User, {
      name: role === Role.ACCOUNTANT ? 'Kế toán nhật ký' : 'Audit Test',
      email: `audit-test-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
      // Not the one active accountant (migration 067's index).
      isActive: role !== Role.ACCOUNTANT,
    });
    const userId = identifiers[0].id as number;
    userIds.push(userId);
    return userId;
  }

  async function newRequest(): Promise<{ id: number; userId: number }> {
    const userId = await newUser();
    await wallets.adjust(userId, accountantId, {
      amount: 1_000_000,
      note: 'Nạp tiền thử nhật ký',
    });
    const account = await bankAccounts.create(userId, {
      bankCode: 'VCB',
      bankName: 'Ngân hàng thử nghiệm',
      accountNumber: '1012345678',
      accountHolderName: 'NGUYEN VAN A',
    });
    const request = await withdrawals.create(userId, {
      bankAccountId: account.id,
      amount: AMOUNT,
    });
    return { id: request.id, userId };
  }

  const timeline = async (targetType: AuditTargetType, targetId: number) =>
    (
      await auditLog.findAll(
        Object.assign(new AuditLogQueryDto(), {
          limit: 100,
          targetType,
          targetId,
          order: SortOrder.ASC,
        }),
      )
    ).items;

  const actions = async (targetType: AuditTargetType, targetId: number) =>
    (await timeline(targetType, targetId)).map((row) => row.action);

  // ── The table ──────────────────────────────────────────────────────────

  it('never lets a row be changed or deleted', async () => {
    await dataSource.transaction((manager) =>
      auditLog.record(manager, {
        actor: SYSTEM_ACTOR,
        action: AuditAction.PLATFORM_SETTINGS_UPDATED,
        targetType: AuditTargetType.PLATFORM_SETTINGS,
        targetId: -1,
        data: { test: true },
      }),
    );
    const row = await dataSource.manager.findOneByOrFail(AuditLog, {
      targetType: AuditTargetType.PLATFORM_SETTINGS,
      targetId: -1,
    });

    await expect(
      dataSource.query(
        `UPDATE "AuditLogs" SET "action" = 'forged' WHERE "id" = $1`,
        [row.id],
      ),
    ).rejects.toThrow(/append-only/);
    await expect(
      dataSource.query(`DELETE FROM "AuditLogs" WHERE "id" = $1`, [row.id]),
    ).rejects.toThrow(/append-only/);
    await expect(dataSource.query(`TRUNCATE "AuditLogs"`)).rejects.toThrow(
      /append-only/,
    );
    expect(
      (await dataSource.manager.findOneByOrFail(AuditLog, { id: row.id }))
        .action,
    ).toBe(AuditAction.PLATFORM_SETTINGS_UPDATED);
  });

  it('commits with its action and rolls back with it', async () => {
    const marker = -Math.floor(Math.random() * 1_000_000) - 2;
    await expect(
      dataSource.transaction(async (manager) => {
        await auditLog.record(manager, {
          actor: accountantId,
          action: AuditAction.WALLET_ADJUSTED,
          targetType: AuditTargetType.WALLET,
          targetId: marker,
        });
        throw new Error('the action failed');
      }),
    ).rejects.toThrow('the action failed');
    expect(
      await dataSource.manager.countBy(AuditLog, { targetId: marker }),
    ).toBe(0);
  });

  it('copies who acted and where from, at the time', async () => {
    const owner = await newUser();
    await runWithRequestOrigin(
      { ip: '203.0.113.7', userAgent: 'Playwright test' },
      () =>
        wallets.adjust(owner, accountantId, {
          amount: 50_000,
          note: 'Bù phí chuyển khoản',
        }),
    );
    const [row] = await timeline(AuditTargetType.WALLET, owner);
    expect(row).toMatchObject({
      action: AuditAction.WALLET_ADJUSTED,
      actor: {
        id: accountantId,
        role: Role.ACCOUNTANT,
        name: 'Kế toán nhật ký',
      },
      data: { amount: 50_000, note: 'Bù phí chuyển khoản' },
      ip: '203.0.113.7',
      userAgent: 'Playwright test',
    });
    expect(row.actor.email).toMatch(/^audit-test-/);

    const actors = await auditLog.actors();
    expect(actors.find((actor) => actor.id === accountantId)).toMatchObject({
      role: Role.ACCOUNTANT,
      name: 'Kế toán nhật ký',
    });
  });

  // ── Withdrawals: the timeline ──────────────────────────────────────────

  it('logs a request paid by hand and one refused', async () => {
    const paid = await newRequest();
    const refused = await newRequest();

    await withdrawals.pay(paid.id, accountantId, {
      payoutReference: 'FT26344001',
    });
    await withdrawals.reject(refused.id, accountantId, {
      adminNote: 'Sai tên chủ tài khoản',
    });

    const [paidRow] = await timeline(AuditTargetType.WITHDRAWAL, paid.id);
    expect(paidRow).toMatchObject({
      action: AuditAction.WITHDRAWAL_PAID_MANUAL,
      actor: { id: accountantId, role: Role.ACCOUNTANT },
      data: {
        amount: AMOUNT,
        from: 'pending',
        to: 'paid',
        payoutReference: 'FT26344001',
      },
    });
    const [refusedRow] = await timeline(AuditTargetType.WITHDRAWAL, refused.id);
    expect(refusedRow).toMatchObject({
      action: AuditAction.WITHDRAWAL_REJECTED,
      data: { reason: 'Sai tên chủ tài khoản', to: 'rejected' },
    });
  });

  it('logs a PayOS payout and what PayOS answered, as the system', async () => {
    const request = await newRequest();
    gateway.sendResults.set(
      `LMW${request.id}`,
      new PayoutUnsentError('Số tài khoản không hợp lệ'),
    );
    await withdrawals.sendPayout(request.id, accountantId);
    // Sent again after the account was fixed, and PayOS pays it.
    gateway.sendResults.set(`LMW${request.id}`, paidState('FT26344002'));
    await withdrawals.sendPayout(request.id, accountantId);

    const rows = await timeline(AuditTargetType.WITHDRAWAL, request.id);
    expect(rows.map((row) => row.action)).toEqual([
      AuditAction.WITHDRAWAL_PAYOUT_SENT,
      AuditAction.WITHDRAWAL_PAYOUT_FAILED,
      AuditAction.WITHDRAWAL_PAYOUT_SENT,
      AuditAction.WITHDRAWAL_PAYOUT_SUCCEEDED,
    ]);
    expect(rows[0].actor.role).toBe(Role.ACCOUNTANT);
    expect(rows[1]).toMatchObject({
      actor: { id: null, role: AuditActorRole.SYSTEM },
      data: { reason: 'Số tài khoản không hợp lệ', to: 'pending' },
    });
    expect(rows[3]).toMatchObject({
      actor: { role: AuditActorRole.SYSTEM },
      data: { payoutReference: 'FT26344002', to: 'paid' },
    });
  });

  it('logs a failure the reconcile pass finds', async () => {
    const request = await newRequest();
    await withdrawals.sendPayout(request.id, accountantId);
    gateway.states.set(`LMW${request.id}`, failedState('Ngân hàng từ chối'));
    await withdrawals.reconcilePayouts();

    expect(await actions(AuditTargetType.WITHDRAWAL, request.id)).toEqual([
      AuditAction.WITHDRAWAL_PAYOUT_SENT,
      AuditAction.WITHDRAWAL_PAYOUT_FAILED,
    ]);
  });

  it('logs a batch, each request in it, and every printed statement', async () => {
    const first = await newRequest();
    const second = await newRequest();
    const result = await batches.sendPayouts(
      [first.id, second.id],
      accountantId,
    );
    const batchId = result.batch!.id;
    await batches.batchStatement(batchId, accountantId);
    await batches.requestStatement(first.id, accountantId);

    expect(await actions(AuditTargetType.PAYOUT_BATCH, batchId)).toEqual([
      AuditAction.PAYOUT_BATCH_CREATED,
      AuditAction.PAYOUT_BATCH_STATEMENT_PRINTED,
    ]);
    const [created] = await timeline(AuditTargetType.PAYOUT_BATCH, batchId);
    expect(created.data).toMatchObject({
      withdrawalIds: [first.id, second.id],
      totalAmount: 2 * AMOUNT,
    });

    const firstRows = await timeline(AuditTargetType.WITHDRAWAL, first.id);
    expect(firstRows.map((row) => row.action)).toEqual([
      AuditAction.WITHDRAWAL_PAYOUT_SENT,
      AuditAction.WITHDRAWAL_STATEMENT_PRINTED,
    ]);
    expect(firstRows[0].batchId).toBe(batchId);
  });
});
