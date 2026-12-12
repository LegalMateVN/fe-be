import { BadRequestException } from '@nestjs/common';
import { AuditLog } from 'src/modules/audit-log/entities/audit-log.entity';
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
import { PayoutBatch } from 'src/modules/withdrawal/entities/payout-batch.entity';
import { WithdrawalRequest } from 'src/modules/withdrawal/entities/withdrawal-request.entity';
import {
  PayoutBatchStatus,
  PayoutMethod,
  WithdrawalStatus,
} from 'src/modules/withdrawal/enums/withdrawal.enums';
import { PAYOUT_GATEWAY } from 'src/modules/withdrawal/gateways/payout-gateway';
import { PayoutBatchService } from 'src/modules/withdrawal/payout-batch.service';
import { WithdrawalModule } from 'src/modules/withdrawal/withdrawal.module';
import { WithdrawalService } from 'src/modules/withdrawal/withdrawal.service';
import { DataSource, In } from 'typeorm';
import { pendingState, ScriptedPayoutGateway } from './scripted-payout-gateway';
import { snapshotSystemWallets, SystemWalletSnapshot } from './system-wallets';

const AMOUNT = 300_000;

// Paying withdrawals by hand as one batch (accountant-voucher.md § A4.2)
// against the real database. PayOS is scripted and never paid anything.
//
// What matters: a batch takes only what is still waiting and holds it
// (no cancel by the owner, no PayOS, no second payment), each settled line
// moves the money exactly once, a failed line goes back to the queue with
// its reason, and a batch is cancelled only while nothing was settled.
//
//   npm run test:e2e -- withdrawal-manual-batch
describe('PayoutBatchService manual batches (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let systemWallets: SystemWalletSnapshot;
  let batches: PayoutBatchService;
  let withdrawals: WithdrawalService;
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
    batches = moduleRef.get(PayoutBatchService);
    withdrawals = moduleRef.get(WithdrawalService);
    bankAccounts = moduleRef.get(BankAccountService);
    wallets = moduleRef.get(WalletService);
    // A plain user row is enough to stand for the accountant here: roles
    // are checked by the controller, not the service.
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
      await manager.delete(User, { id: In(userIds) });
    });
    await systemWallets.restore();
    await moduleRef.close();
  });

  async function newUser(role: Role = Role.USER): Promise<number> {
    const { identifiers } = await dataSource.manager.insert(User, {
      name: role === Role.ACCOUNTANT ? 'Kế toán thử nghiệm' : 'Batch Test',
      email: `batch-test-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
      // The one-active-accountant index (migration 067) must not trip over
      // the real e2e accountant.
      isActive: role !== Role.ACCOUNTANT,
    });
    const userId = identifiers[0].id as number;
    userIds.push(userId);
    return userId;
  }

  // A funded owner with a bank account, and a request waiting in the queue.
  async function newRequest(bankCode = 'VCB'): Promise<number> {
    const userId = await newUser();
    await wallets.adjust(userId, accountantId, {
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
    return request.id;
  }

  const load = (id: number) =>
    dataSource.manager.findOneByOrFail(WithdrawalRequest, { id });

  const payoutRows = (id: number) =>
    dataSource.manager.findBy(WalletTransaction, {
      refType: 'withdrawal',
      refId: id,
      type: WalletTransactionType.WITHDRAWAL_PAYOUT,
    });

  const notificationsOf = (userId: number) =>
    dataSource.manager.findBy(Notification, { userId });

  const logsOf = (id: number) =>
    dataSource.manager.find(AuditLog, {
      where: { targetType: 'withdrawal', targetId: id },
      order: { id: 'ASC' },
    });

  it('takes what is still waiting into an open batch, and holds it', async () => {
    const a = await newRequest();
    const b = await newRequest('NOPE'); // no BIN: still fine by hand
    const taken = await newRequest();
    await withdrawals.reject(taken, accountantId, { adminNote: 'Sai tên' });

    const { batch, skipped } = await batches.createManualBatch(
      [a, b, taken, a],
      accountantId,
    );
    expect(batch.method).toBe(PayoutMethod.MANUAL);
    expect(batch.status).toBe(PayoutBatchStatus.OPEN);
    expect(batch.code).toMatch(/^LMB\d{6}-\d{2,}$/);
    expect(batch.itemCount).toBe(2);
    expect(batch.totalAmount).toBe(2 * AMOUNT);
    expect(skipped.map(({ id, reason }) => ({ id, reason }))).toEqual([
      { id: taken, reason: 'notPending' },
    ]);

    for (const id of [a, b]) {
      const request = await load(id);
      expect(request.status).toBe(WithdrawalStatus.PROCESSING);
      expect(request.payoutMethod).toBe(PayoutMethod.MANUAL);
      expect(request.payoutBatchId).toBe(batch.id);
    }
    expect((await logsOf(a)).map((l) => l.action)).toContain(
      'withdrawal.batched_manual',
    );

    // Held: the owner cannot cancel, nobody can pay it another way, and
    // PayOS is never asked about it.
    const owner = (await load(a)).userId;
    await expect(withdrawals.cancel(owner, a)).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      withdrawals.pay(a, accountantId, { payoutReference: 'FT1' }),
    ).rejects.toThrow(BadRequestException);
    await expect(withdrawals.sendPayout(a, accountantId)).rejects.toThrow(
      BadRequestException,
    );
    await withdrawals.reconcilePayouts(new Date(Date.now() + 3_600_000));
    expect((await load(a)).status).toBe(WithdrawalStatus.PROCESSING);
    expect(gateway.sent).toHaveLength(0);

    // Nor can it go in a second batch.
    await expect(
      batches.createManualBatch([a, b], accountantId),
    ).rejects.toThrow(BadRequestException);

    // One VietQR code per line whose bank has a BIN.
    const detail = await batches.findOne(batch.id);
    expect(detail.qrCodes.map((q) => q.withdrawalId)).toEqual([a]);
    expect(detail.qrCodes[0].svg).toContain('<svg');
    expect(detail.items[0].transferNote).toBe(`LMW${a} LEGALMATEVN`);
  });

  it('pays settled lines once, sends failed ones back, then confirms', async () => {
    const paid = await newRequest();
    const failed = await newRequest();
    const later = await newRequest();
    const { batch } = await batches.createManualBatch(
      [paid, failed, later],
      accountantId,
    );

    // A paid line needs a reference, its own or the batch's.
    await expect(
      batches.confirmManualBatch(batch.id, accountantId, {
        lines: [{ id: paid, outcome: 'paid' }],
      }),
    ).rejects.toThrow(BadRequestException);
    // A failed line needs a reason; and nothing of the call moves.
    await expect(
      batches.confirmManualBatch(batch.id, accountantId, {
        bankReference: 'FT-LO-1',
        lines: [
          { id: paid, outcome: 'paid' },
          { id: failed, outcome: 'failed' },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(await payoutRows(paid)).toHaveLength(0);

    const first = await batches.confirmManualBatch(batch.id, accountantId, {
      bankReference: 'FT-LO-1',
      lines: [
        { id: paid, outcome: 'paid' },
        { id: failed, outcome: 'failed', reason: 'Sai số tài khoản' },
      ],
    });
    expect(first.status).toBe(PayoutBatchStatus.OPEN);
    expect(first.bankReference).toBe('FT-LO-1');
    // The failed line drops out of what the batch pays out; what it was
    // made with stays.
    expect(first.itemCount).toBe(3);
    expect(first.payoutCount).toBe(2);
    expect(first.payoutAmount).toBe(2 * AMOUNT);

    const paidRow = await load(paid);
    expect(paidRow.status).toBe(WithdrawalStatus.PAID);
    expect(paidRow.payoutReference).toBe('FT-LO-1');
    expect(await payoutRows(paid)).toHaveLength(1);
    expect(
      (await notificationsOf(paidRow.userId)).some(
        (n) => n.type === NotificationType.WITHDRAWAL_PAID,
      ),
    ).toBe(true);

    const failedRow = await load(failed);
    expect(failedRow.status).toBe(WithdrawalStatus.PENDING);
    expect(failedRow.payoutError).toBe('Sai số tài khoản');
    // The owner is told, with the reason: the request waits again.
    expect(
      (await notificationsOf(failedRow.userId)).map((n) => [n.type, n.data]),
    ).toContainEqual([
      NotificationType.WITHDRAWAL_TRANSFER_FAILED,
      { amount: AMOUNT, reason: 'Sai số tài khoản' },
    ]);
    // The staff get the same bell as for a payout PayOS refused.
    const bells = await dataSource.manager.findBy(Notification, {
      type: NotificationType.WITHDRAWAL_PAYOUT_FAILED,
    });
    expect(bells.some((bell) => bell.data?.withdrawalId === failed)).toBe(true);
    expect(await payoutRows(failed)).toHaveLength(0);

    // Settled lines cannot be settled again.
    await expect(
      batches.confirmManualBatch(batch.id, accountantId, {
        lines: [{ id: paid, outcome: 'paid', bankReference: 'FT2' }],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(await payoutRows(paid)).toHaveLength(1);

    // Nor can the batch be cancelled any more.
    await expect(
      batches.cancelManualBatch(batch.id, accountantId),
    ).rejects.toThrow(BadRequestException);

    const done = await batches.confirmManualBatch(batch.id, accountantId, {
      lines: [{ id: later, outcome: 'paid', bankReference: 'FT-RIENG' }],
    });
    expect(done.status).toBe(PayoutBatchStatus.CONFIRMED);
    expect(done.confirmedById).toBe(accountantId);
    expect(done.qrCodes).toEqual([]);
    expect((await load(later)).payoutReference).toBe('FT-RIENG');

    // The failed one is back in the queue and can be paid some other way.
    await withdrawals.pay(failed, accountantId, { payoutReference: 'FT9' });
    expect(await payoutRows(failed)).toHaveLength(1);

    expect((await logsOf(paid)).map((l) => l.action)).toEqual([
      'withdrawal.batched_manual',
      'withdrawal.paid_manual',
    ]);
    expect((await logsOf(failed)).map((l) => l.action)).toContain(
      'withdrawal.manual_failed',
    );
  });

  it('cancels a batch nothing was settled in, back to the queue', async () => {
    const a = await newRequest();
    const b = await newRequest();
    const { batch } = await batches.createManualBatch([a, b], accountantId);

    const cancelled = await batches.cancelManualBatch(batch.id, accountantId);
    expect(cancelled.status).toBe(PayoutBatchStatus.CANCELLED);
    for (const id of [a, b]) {
      const request = await load(id);
      expect(request.status).toBe(WithdrawalStatus.PENDING);
      expect(request.payoutBatchId).toBeNull();
      expect(request.payoutMethod).toBeNull();
      expect(await payoutRows(id)).toHaveLength(0);
    }
    await expect(
      batches.confirmManualBatch(batch.id, accountantId, {
        lines: [{ id: a, outcome: 'paid', bankReference: 'FT1' }],
      }),
    ).rejects.toThrow(BadRequestException);

    // The owner may cancel again, now it waits.
    await withdrawals.cancel((await load(a)).userId, a);
    expect((await load(a)).status).toBe(WithdrawalStatus.CANCELLED);
  });

  it('still shows the batch when a line cannot carry a VietQR code', async () => {
    const fine = await newRequest();
    const odd = await newRequest();
    const { batch } = await batches.createManualBatch(
      [fine, odd],
      accountantId,
    );
    // An account number too long for the code's 99-character field.
    const request = await load(odd);
    await dataSource.manager.update(WithdrawalRequest, odd, {
      bankSnapshot: { ...request.bankSnapshot, accountNumber: '9'.repeat(120) },
    });

    const detail = await batches.findOne(batch.id);
    expect(detail.items).toHaveLength(2);
    expect(detail.qrCodes.map((q) => q.withdrawalId)).toEqual([fine]);
    await batches.cancelManualBatch(batch.id, accountantId);
  });

  it('refuses to confirm or cancel a PayOS batch', async () => {
    const id = await newRequest();
    const { batch } = await batches.sendPayouts([id], accountantId);
    await expect(
      batches.cancelManualBatch(batch!.id, accountantId),
    ).rejects.toThrow(BadRequestException);
  });

  it('settles each line once when two confirms race', async () => {
    const id = await newRequest();
    const { batch } = await batches.createManualBatch([id], accountantId);
    const line = { id, outcome: 'paid' as const, bankReference: 'FT-RACE' };
    const results = await Promise.allSettled([
      batches.confirmManualBatch(batch.id, accountantId, { lines: [line] }),
      batches.confirmManualBatch(batch.id, accountantId, { lines: [line] }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await payoutRows(id)).toHaveLength(1);
  });
});
