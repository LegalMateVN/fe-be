import { HttpException } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { Role } from 'src/global/globalEnum';
import { MailService } from 'src/modules/mail/mail.service';
import { AccountDeletionCodeService } from 'src/modules/user/account-deletion-code.service';
import { AccountDeletionCode } from 'src/modules/user/entities/account-deletion-code.entity';
import { User } from 'src/modules/user/entities/user.entity';
import { DataSource, In } from 'typeorm';

// The code an account without a password (made through Google) confirms its
// own deletion with (keycloak-auth.md, "Đăng nhập bằng Google"), against
// the real database: six digits, only the hash kept, one a minute, five
// tries, used once.
//
//   npm run test:e2e -- account-deletion-code
describe('AccountDeletionCodeService (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let codes: AccountDeletionCodeService;
  const sent: { to: string; code: string }[] = [];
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
        TypeOrmModule.forFeature([AccountDeletionCode]),
      ],
      providers: [
        AccountDeletionCodeService,
        {
          provide: MailService,
          useValue: {
            sendAccountDeletionCode: (to: string, code: string) => {
              sent.push({ to, code });
              return Promise.resolve();
            },
          },
        },
      ],
    }).compile();
    dataSource = moduleRef.get(DataSource);
    codes = moduleRef.get(AccountDeletionCodeService);
  });

  afterAll(async () => {
    await dataSource.manager.delete(AccountDeletionCode, {
      userId: In(userIds),
    });
    await dataSource.manager.delete(User, { id: In(userIds) });
    await moduleRef.close();
  });

  async function newUser(): Promise<Pick<User, 'id' | 'email'>> {
    const email = `deletion-code-${Date.now()}-${Math.random()}@example.com`;
    const { identifiers } = await dataSource.manager.insert(User, {
      name: 'Deletion Code Test',
      email,
      phone: '0912345678',
      password: null,
      dateOfBirth: new Date('1995-01-01'),
      role: Role.USER,
    });
    const id = identifiers[0].id as number;
    userIds.push(id);
    return { id, email };
  }

  async function codeFor(
    user: Pick<User, 'id' | 'email'>,
    now?: Date,
  ): Promise<string> {
    await codes.issue(user, now);
    return sent[sent.length - 1].code;
  }

  it('mails a 6-digit code to the owner and keeps only its hash', async () => {
    const user = await newUser();

    const issued = await codes.issue(user);

    const mail = sent[sent.length - 1];
    expect(mail.to).toBe(user.email);
    expect(mail.code).toMatch(/^\d{6}$/);
    expect(issued.sentTo).toMatch(/^de\*\*\*@example\.com$/);
    const row = await dataSource.manager.findOneByOrFail(AccountDeletionCode, {
      userId: user.id,
    });
    expect(row.codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.codeHash).not.toContain(mail.code);
  });

  it('allows one code a minute', async () => {
    const user = await newUser();
    await codes.issue(user);

    const error = (await codes
      .issue(user)
      .catch((e: unknown) => e)) as HttpException;
    expect(error.getStatus()).toBe(429);
  });

  it('takes the right code once', async () => {
    const user = await newUser();
    const code = await codeFor(user);

    await codes.consume(user.id, code);
    await expect(codes.consume(user.id, code)).rejects.toThrow('hết hạn');
  });

  it('gives five tries, then the code is dead', async () => {
    const user = await newUser();
    const code = await codeFor(user);
    const wrong = code === '000000' ? '111111' : '000000';

    await expect(codes.consume(user.id, wrong)).rejects.toThrow(
      'còn 4 lần thử',
    );
    for (let i = 0; i < 3; i++) {
      await codes.consume(user.id, wrong).catch(() => undefined);
    }
    await expect(codes.consume(user.id, wrong)).rejects.toThrow('hết hạn');
    await expect(codes.consume(user.id, code)).rejects.toThrow('hết hạn');
  });

  it('retires a code once a newer one is sent', async () => {
    const user = await newUser();
    const first = await codeFor(user);
    const second = await codeFor(user, new Date(Date.now() + 61_000));

    if (first !== second) {
      await expect(codes.consume(user.id, first)).rejects.toThrow('không đúng');
    }
    await codes.consume(user.id, second);
  });

  it('lets only one of two simultaneous submits through', async () => {
    const user = await newUser();
    const code = await codeFor(user);

    const results = await Promise.allSettled([
      codes.consume(user.id, code),
      codes.consume(user.id, code),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('gives a spent code back for another try', async () => {
    const user = await newUser();
    const code = await codeFor(user);
    await codes.consume(user.id, code);

    await codes.giveBack(user.id);

    await codes.consume(user.id, code);
  });
});
