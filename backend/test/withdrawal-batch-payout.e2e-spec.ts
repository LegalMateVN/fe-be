import { BadRequestException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { PageOptionsDto } from 'src/common/pagination';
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
import {
  PAYOUT_GATEWAY,
  PayoutUnsentError,
} from 'src/modules/withdrawal/gateways/payout-gateway';
import { PayoutBatchService } from 'src/modules/withdrawal/payout-batch.service';
import { WithdrawalModule } from 'src/modules/withdrawal/withdrawal.module';
import { WithdrawalService } from 'src/modules/withdrawal/withdrawal.service';
import { DataSource, In } from 'typeorm';
import {
  paidState,
  pendingState,
  ScriptedPayoutGateway,
} from './scripted-payout-gateway';
import { snapshotSystemWallets, SystemWalletSnapshot } from './system-wallets';

const AMOUNT = 300_000;

// Paying several withdrawals through PayOS at once (accountant-voucher.md
// § A4.1) against the real database, with PayOS scripted so no real money
// moves.
//
// What matters: each request is its own payout (one failing never stops
// the others), nothing is sent unless the PayOS wallet covers all of them,
// a request is never sent twice however the button is pressed, and the
// reconcile pass only asks PayOS about what was sent to PayOS.
//
//   npm run test:e2e -- withdrawal-batch-payout
describe('PayoutBatchService (database)', () => {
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

  it('sends each ticked request as its own payout, all in one batch', async () => {
    const paid = await newRequest();
    const refused = await newRequest();
    const waiting = await newRequest();
    gateway.sendResults.set(`LMW${paid}`, paidState('FT100'));
    gateway.sendResults.set(
      `LMW${refused}`,
      new PayoutUnsentError('Số tài khoản không hợp lệ'),
    );

    const result = await batches.sendPayouts(
      [paid, refused, waiting],
      accountantId,
    );

    // One order per request, each with its own key and the LMW note.
    expect(gateway.sent.map((order) => order.referenceId)).toEqual([
      `LMW${paid}`,
      `LMW${refused}`,
      `LMW${waiting}`,
    ]);
    expect(new Set(gateway.sent.map((o) => o.idempotencyKey)).size).toBe(3);
    expect(gateway.sent[0].description).toBe(`LMW${paid} LEGALMATEVN`);

    const outcomes = Object.fromEntries(
      result.results.map((r) => [r.id, r.outcome]),
    );
    expect(outcomes).toEqual({
      [paid]: 'paid',
      [refused]: 'refused',
      [waiting]: 'processing',
    });
    expect(result.results.find((r) => r.id === refused)!.reason).toBe(
      'Số tài khoản không hợp lệ',
    );

    const batch = result.batch!;
    expect(batch.code).toMatch(/^LMB\d{6}-\d{2,}$/);
    expect(batch.method).toBe(PayoutMethod.PAYOS);
    expect(batch.status).toBe(PayoutBatchStatus.CONFIRMED);
    expect(batch.itemCount).toBe(3);
    expect(batch.totalAmount).toBe(3 * AMOUNT);

    // Money only left for the one PayOS paid; the refused one is back in
    // the queue with its reason, the other still out at PayOS.
    expect(await payoutRows(paid)).toHaveLength(1);
    expect(await payoutRows(refused)).toHaveLength(0);
    expect(await payoutRows(waiting)).toHaveLength(0);
    for (const id of [paid, refused, waiting]) {
      const request = await load(id);
      expect(request.payoutMethod).toBe(PayoutMethod.PAYOS);
      expect(request.payoutBatchId).toBe(batch.id);
    }
    const refusedRow = await load(refused);
    expect(refusedRow.status).toBe(WithdrawalStatus.PENDING);
    // Its owner is told why, and that the request waits again.
    const bells = await dataSource.manager.findBy(Notification, {
      userId: refusedRow.userId,
      type: NotificationType.WITHDRAWAL_TRANSFER_FAILED,
    });
    expect(bells.map((bell) => bell.data)).toEqual([
      { amount: AMOUNT, reason: 'Số tài khoản không hợp lệ' },
    ]);

    const detail = await batches.findOne(batch.id);
    // The refused one drops out of what the batch pays out, here and on
    // the list.
    expect(detail.payoutCount).toBe(2);
    expect(detail.payoutAmount).toBe(2 * AMOUNT);
    const listed = (
      await batches.findAll(
        Object.assign(new PageOptionsDto(), { page: 1, limit: 50 }),
      )
    ).items.find((item) => item.id === batch.id)!;
    expect([listed.payoutCount, listed.payoutAmount]).toEqual([2, 2 * AMOUNT]);
    expect(detail.items.map((item) => item.id)).toEqual(
      [paid, refused, waiting].sort((a, b) => a - b),
    );
    expect(detail.items[0].payoutBatchCode).toBe(batch.code);
  });

  it('leaves out what PayOS cannot pay now, and says why', async () => {
    const ok = await newRequest();
    const noBin = await newRequest('NOPE');
    const taken = await newRequest();
    await withdrawals.sendPayout(taken, accountantId);
    gateway.sent.length = 0;
    const missing = 2_000_000_000;

    const preview = await batches.preview([ok, noBin, taken, missing]);
    expect(preview.eligible.map((r) => r.id)).toEqual([ok]);
    expect(preview.skipped.map(({ id, reason }) => ({ id, reason }))).toEqual([
      { id: noBin, reason: 'bankUnsupported' },
      { id: taken, reason: 'notPending' },
      { id: missing, reason: 'notFound' },
    ]);
    expect(preview.totalAmount).toBe(AMOUNT);
    expect(preview.payosBalance).toBe(10_000_000);
    expect(preview.balanceEnough).toBe(true);
    // Looking moves nothing.
    expect(gateway.sent).toHaveLength(0);

    const result = await batches.sendPayouts(
      [ok, noBin, taken, missing],
      accountantId,
    );
    expect(gateway.sent.map((order) => order.referenceId)).toEqual([
      `LMW${ok}`,
    ]);
    expect(
      result.results.filter((r) => r.outcome === 'skipped').map((r) => r.id),
    ).toEqual([noBin, taken, missing]);
    expect(result.batch!.itemCount).toBe(1);
    expect((await load(noBin)).payoutBatchId).toBeNull();
  });

  it('sends nothing when the PayOS wallet cannot cover them all', async () => {
    const first = await newRequest();
    const second = await newRequest();
    gateway.balance = 2 * AMOUNT - 1;
    const batchesBefore = await dataSource.manager.count(PayoutBatch);

    expect((await batches.preview([first, second])).balanceEnough).toBe(false);
    await expect(
      batches.sendPayouts([first, second], accountantId),
    ).rejects.toThrow(BadRequestException);

    expect(gateway.sent).toHaveLength(0);
    expect(await dataSource.manager.count(PayoutBatch)).toBe(batchesBefore);
    expect((await load(first)).status).toBe(WithdrawalStatus.PENDING);
  });

  it('refuses a selection with nothing PayOS can pay', async () => {
    const noBin = await newRequest('NOPE');
    await expect(batches.sendPayouts([noBin], accountantId)).rejects.toThrow(
      BadRequestException,
    );
    expect(gateway.sent).toHaveLength(0);
  });

  it('sends each request once when the button is pressed twice at once', async () => {
    const ids = [await newRequest(), await newRequest(), await newRequest()];

    const presses = await Promise.allSettled([
      batches.sendPayouts(ids, accountantId),
      batches.sendPayouts(ids, accountantId),
    ]);

    // Every request went to PayOS exactly once.
    expect(gateway.sent.map((o) => o.referenceId).sort()).toEqual(
      ids.map((id) => `LMW${id}`).sort(),
    );
    // The second press either found nothing left to send (refused before
    // making a batch) or sent nothing it had not already lost the race for.
    const sentIds: number[] = [];
    for (const press of presses) {
      if (press.status === 'rejected') {
        expect(press.reason).toBeInstanceOf(BadRequestException);
        continue;
      }
      const result = press.value;
      sentIds.push(
        ...result.results
          .filter((r) => r.outcome !== 'skipped')
          .map((r) => r.id),
      );
      // A batch that ended up sending nothing is kept, cancelled.
      if (result.batch!.itemCount === 0) {
        expect(result.batch!.status).toBe(PayoutBatchStatus.CANCELLED);
      }
    }
    expect(sentIds.sort()).toEqual([...ids].sort());
  });

  it('numbers the batches of a day one after another', async () => {
    const first = await batches.sendPayouts([await newRequest()], accountantId);
    const second = await batches.sendPayouts(
      [await newRequest()],
      accountantId,
    );
    const number = (code: string) => Number(code.split('-')[1]);
    expect(second.batch!.code.slice(0, 10)).toBe(
      first.batch!.code.slice(0, 10),
    );
    expect(number(second.batch!.code)).toBe(number(first.batch!.code) + 1);
  });

  it('records a request paid by hand as manual, out of its PayOS batch', async () => {
    const id = await newRequest();
    gateway.sendResult = new PayoutUnsentError('Tài khoản bị khoá');
    await batches.sendPayouts([id], accountantId);
    expect((await load(id)).payoutBatchId).not.toBeNull();

    await withdrawals.pay(id, accountantId, { payoutReference: 'FT777' });

    const request = await load(id);
    expect(request.status).toBe(WithdrawalStatus.PAID);
    expect(request.payoutMethod).toBe(PayoutMethod.MANUAL);
    expect(request.payoutBatchId).toBeNull();
  });

  it('asks PayOS only about what was sent to PayOS', async () => {
    const id = await newRequest();
    // What a batch paid by hand (§ A4.2) looks like while the accountant
    // makes the transfers: `processing`, but nothing PayOS knows about.
    await dataSource.manager.update(WithdrawalRequest, id, {
      status: WithdrawalStatus.PROCESSING,
      payoutMethod: PayoutMethod.MANUAL,
      payoutSentAt: new Date(Date.now() - 10 * 60_000),
    });
    gateway.states.set(`LMW${id}`, null);

    await withdrawals.reconcilePayouts();

    // Not turned back into `pending` as "PayOS never received it".
    const request = await load(id);
    expect(request.status).toBe(WithdrawalStatus.PROCESSING);
    expect(request.payoutError).toBeNull();
  });
});
