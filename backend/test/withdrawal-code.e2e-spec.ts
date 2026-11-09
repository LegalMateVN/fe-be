import { BadRequestException, HttpException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { Role } from 'src/global/globalEnum';
import { MailService } from 'src/modules/mail/mail.service';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { PlatformSettingsService } from 'src/modules/platform-settings/platform-settings.service';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from 'src/modules/wallet/entities/wallet.entity';
import { WalletService } from 'src/modules/wallet/wallet.service';
import { BankAccountService } from 'src/modules/withdrawal/bank-account.service';
import { BankAccount } from 'src/modules/withdrawal/entities/bank-account.entity';
import { WithdrawalCode } from 'src/modules/withdrawal/entities/withdrawal-code.entity';
import { WithdrawalRequest } from 'src/modules/withdrawal/entities/withdrawal-request.entity';
import { WithdrawalCodeService } from 'src/modules/withdrawal/withdrawal-code.service';
import { WithdrawalModule } from 'src/modules/withdrawal/withdrawal.module';
import { DataSource, In } from 'typeorm';
import { snapshotSystemWallets, SystemWalletSnapshot } from './system-wallets';

// The mailed code that approves a withdrawal (phase2-data-model.md §3.3,
// "Xác nhận rút tiền bằng email"), against the real database: bound to one
// account and amount, five tries, ten minutes, used once — and a request
// the code approved still moves its money exactly as before.
//
//   npm run test:e2e -- withdrawal-code
describe('WithdrawalCodeService (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let systemWallets: SystemWalletSnapshot;
  let codes: WithdrawalCodeService;
  let bankAccounts: BankAccountService;
  let wallets: WalletService;
  let minAmount: number;
  const sent: { to: string; code: string; amount: number }[] = [];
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
      .overrideProvider(MailService)
      .useValue({
        sendWithdrawalCode: (
          to: string,
          mail: { code: string; amount: number },
        ) => {
          sent.push({ to, code: mail.code, amount: mail.amount });
          return Promise.resolve();
        },
      })
      .compile();
    dataSource = moduleRef.get(DataSource);
    systemWallets = await snapshotSystemWallets(dataSource);
    codes = moduleRef.get(WithdrawalCodeService);
    bankAccounts = moduleRef.get(BankAccountService);
    wallets = moduleRef.get(WalletService);
    minAmount = (await moduleRef.get(PlatformSettingsService).get())
      .minWithdrawalAmount;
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
      await manager.delete(WithdrawalCode, { userId: In(userIds) });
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
      name: 'Withdrawal Code Test',
      email: `withdrawal-code-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
    });
    const userId = identifiers[0].id as number;
    userIds.push(userId);
    return userId;
  }

  async function newOwner(funds = 1_000_000) {
    const userId = await newUser();
    await wallets.adjust(userId, adminId, {
      amount: funds,
      note: 'Nạp tiền thử nghiệm',
    });
    const account = await bankAccounts.create(userId, {
      bankCode: 'VCB',
      bankName: 'Vietcombank',
      accountNumber: '1012345678',
      accountHolderName: 'NGUYEN VAN A',
    });
    return { userId, bankAccountId: account.id };
  }

  // Issues a code for the request and returns it as the owner got it.
  async function codeFor(
    userId: number,
    request: { bankAccountId: number; amount: number },
    now?: Date,
  ): Promise<string> {
    await codes.issue(userId, request, now);
    return sent[sent.length - 1].code;
  }

  const balance = async (userId: number) =>
    (await dataSource.manager.findOneBy(Wallet, { userId }))?.balance ?? 0;

  const requestsOf = (userId: number) =>
    dataSource.manager.findBy(WithdrawalRequest, { userId });

  it('mails a 6-digit code and keeps only its hash', async () => {
    const owner = await newOwner();
    const request = { bankAccountId: owner.bankAccountId, amount: minAmount };

    const issued = await codes.issue(owner.userId, request);

    const mail = sent[sent.length - 1];
    expect(mail.code).toMatch(/^\d{6}$/);
    expect(mail.amount).toBe(minAmount);
    expect(issued.sentTo).toMatch(/^wi\*\*\*@example\.com$/);
    const [row] = await dataSource.manager.findBy(WithdrawalCode, {
      userId: owner.userId,
    });
    expect(row.codeHash).toHaveLength(64);
    expect(row.codeHash).not.toContain(mail.code);
    // Nothing has moved yet.
    expect(await balance(owner.userId)).toBe(1_000_000);
  });

  it('sends nothing for a request that would be refused', async () => {
    const owner = await newOwner();
    const before = sent.length;

    await expect(
      codes.issue(owner.userId, {
        bankAccountId: owner.bankAccountId,
        amount: minAmount - 1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      codes.issue(owner.userId, {
        bankAccountId: owner.bankAccountId,
        amount: 2_000_000,
      }),
    ).rejects.toThrow('Số dư ví không đủ');

    expect(sent.length).toBe(before);
    expect(
      await dataSource.manager.countBy(WithdrawalCode, {
        userId: owner.userId,
      }),
    ).toBe(0);
  });

  it('allows one code a minute', async () => {
    const owner = await newOwner();
    const request = { bankAccountId: owner.bankAccountId, amount: minAmount };
    await codes.issue(owner.userId, request);

    const error = (await codes
      .issue(owner.userId, request)
      .catch((e: unknown) => e)) as HttpException;
    expect(error.getStatus()).toBe(429);
  });

  it('lets a new code be asked for right after one was spent', async () => {
    const owner = await newOwner();
    const request = { bankAccountId: owner.bankAccountId, amount: minAmount };
    const code = await codeFor(owner.userId, request);
    await codes.confirm(owner.userId, { ...request, code });

    const next = await codeFor(owner.userId, request);
    await codes.confirm(owner.userId, { ...request, code: next });
    expect(await requestsOf(owner.userId)).toHaveLength(2);
  });

  it('makes the request with the right code, once', async () => {
    const owner = await newOwner();
    const request = { bankAccountId: owner.bankAccountId, amount: minAmount };
    const code = await codeFor(owner.userId, request);

    const created = await codes.confirm(owner.userId, { ...request, code });

    expect(created.status).toBe('pending');
    expect(await balance(owner.userId)).toBe(1_000_000 - minAmount);
    await expect(
      codes.confirm(owner.userId, { ...request, code }),
    ).rejects.toThrow('hết hạn');
    expect(await requestsOf(owner.userId)).toHaveLength(1);
  });

  it('refuses the code for another amount or account', async () => {
    const owner = await newOwner();
    const request = { bankAccountId: owner.bankAccountId, amount: minAmount };
    const code = await codeFor(owner.userId, request);

    await expect(
      codes.confirm(owner.userId, {
        ...request,
        amount: minAmount + 10_000,
        code,
      }),
    ).rejects.toThrow('yêu cầu khác');
    expect(await requestsOf(owner.userId)).toHaveLength(0);
  });

  it('gives five tries, then the code is dead', async () => {
    const owner = await newOwner();
    const request = { bankAccountId: owner.bankAccountId, amount: minAmount };
    const code = await codeFor(owner.userId, request);
    const wrong = code === '000000' ? '111111' : '000000';

    await expect(
      codes.confirm(owner.userId, { ...request, code: wrong }),
    ).rejects.toThrow('còn 4 lần thử');
    for (let i = 0; i < 3; i++) {
      await codes
        .confirm(owner.userId, { ...request, code: wrong })
        .catch(() => undefined);
    }
    await expect(
      codes.confirm(owner.userId, { ...request, code: wrong }),
    ).rejects.toThrow('hết hạn');
    await expect(
      codes.confirm(owner.userId, { ...request, code }),
    ).rejects.toThrow('hết hạn');
    expect(await requestsOf(owner.userId)).toHaveLength(0);
  });

  it('retires a code once a newer one is sent', async () => {
    const owner = await newOwner();
    const request = { bankAccountId: owner.bankAccountId, amount: minAmount };
    const first = await codeFor(owner.userId, request);
    // Past the one-minute wait.
    const second = await codeFor(
      owner.userId,
      request,
      new Date(Date.now() + 61_000),
    );

    if (first !== second) {
      await expect(
        codes.confirm(owner.userId, { ...request, code: first }),
      ).rejects.toThrow('không đúng');
    }
    await codes.confirm(owner.userId, { ...request, code: second });
    expect(await requestsOf(owner.userId)).toHaveLength(1);
  });

  it('lets only one of two simultaneous submits through', async () => {
    const owner = await newOwner();
    const request = { bankAccountId: owner.bankAccountId, amount: minAmount };
    const code = await codeFor(owner.userId, request);

    const results = await Promise.allSettled([
      codes.confirm(owner.userId, { ...request, code }),
      codes.confirm(owner.userId, { ...request, code }),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await requestsOf(owner.userId)).toHaveLength(1);
    expect(await balance(owner.userId)).toBe(1_000_000 - minAmount);
  });

  it('gives the code back when the request itself is refused', async () => {
    const owner = await newOwner();
    const request = { bankAccountId: owner.bankAccountId, amount: minAmount };
    const code = await codeFor(owner.userId, request);
    // The balance drops below the amount between the code and the submit.
    await wallets.adjust(owner.userId, adminId, {
      amount: -1_000_000,
      note: 'Rút bớt để thử',
    });

    await expect(
      codes.confirm(owner.userId, { ...request, code }),
    ).rejects.toThrow('Số dư ví không đủ');

    // Topped up again, the same code still works.
    await wallets.adjust(owner.userId, adminId, {
      amount: 1_000_000,
      note: 'Nạp lại',
    });
    await codes.confirm(owner.userId, { ...request, code });
    expect(await requestsOf(owner.userId)).toHaveLength(1);
  });
});
