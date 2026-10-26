import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { Role } from 'src/global/globalEnum';
import { t } from 'src/i18n/messages';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationModule } from 'src/modules/consultation/consultation.module';
import { ConsultationEvent } from 'src/modules/consultation/entities/consultation-event.entity';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { LawyerAvailability } from 'src/modules/lawyer/entities/lawyer-availability.entity';
import { LawyerProfile } from 'src/modules/lawyer/entities/lawyer-profile.entity';
import { LawyerService } from 'src/modules/lawyer/entities/lawyer-service.entity';
import {
  ServiceChannel,
  VerificationStatus,
} from 'src/modules/lawyer/enums/lawyer.enums';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { PlatformSetting } from 'src/modules/platform-settings/entities/platform-setting.entity';
import { PracticeArea } from 'src/modules/practice-area/entities/practice-area.entity';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { Wallet } from 'src/modules/wallet/entities/wallet.entity';
import {
  SystemWalletCode,
  TransactionDirection,
} from 'src/modules/wallet/enums/wallet.enums';
import { WalletService } from 'src/modules/wallet/wallet.service';
import { DataSource, In } from 'typeorm';

const MINUTE_MS = 60_000;
const PRICE = 300_000;
const DURATION_MINUTES = 60;

// ConsultationBookingService against the real database (the local stack's
// Postgres, from backend/.env, migrations applied). Booking runs its own
// transaction, so everything is committed and cleaned up afterwards: held
// money is refunded first so ESCROW ends where it started.
//
//   npm run test:e2e -- consultation-booking
describe('ConsultationBookingService (database)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let wallets: WalletService;
  let settings: PlatformSetting;
  let practiceAreaId: number;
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
        ConsultationModule,
      ],
    }).compile();
    dataSource = moduleRef.get(DataSource);
    booking = moduleRef.get(ConsultationBookingService);
    wallets = moduleRef.get(WalletService);
    settings = await dataSource.manager.findOneByOrFail(PlatformSetting, {
      id: 1,
    });
    const area = await dataSource.manager.findOneOrFail(PracticeArea, {
      where: { isActive: true },
      order: { id: 'ASC' },
    });
    practiceAreaId = area.id;
  });

  afterAll(async () => {
    await dataSource.transaction(async (manager) => {
      const consultations = await manager.find(Consultation, {
        where: { userId: In(userIds) },
      });
      for (const consultation of consultations) {
        await wallets.refundConsultation(manager, {
          consultationId: consultation.id,
          userId: consultation.userId,
          amount: consultation.price,
        });
      }
      const consultationIds = consultations.map((row) => row.id);
      if (consultationIds.length > 0) {
        await manager.delete(WalletTransaction, {
          refType: 'consultation',
          refId: In(consultationIds),
        });
        await manager.delete(Consultation, { id: In(consultationIds) });
      }
      await manager.delete(Wallet, { userId: In(userIds) });
      await manager.delete(Notification, { userId: In(userIds) });
      // Profiles, services and windows go with the lawyer (CASCADE).
      await manager.delete(User, { id: In(userIds) });
    });
    await moduleRef.close();
  });

  async function createUser(role: Role, balance = 0): Promise<User> {
    const user = await dataSource.manager.save(User, {
      name: role === Role.LAWYER ? 'Luật sư Đặt Lịch' : 'Khách Đặt Lịch',
      email: `booking-test-${Date.now()}-${Math.random()}@example.com`,
      phone: '0912345678',
      password: 'not-a-hash',
      dateOfBirth: new Date('1995-01-01'),
      role,
    });
    userIds.push(user.id);
    // Setup only: real money only ever enters through the ledger.
    if (balance > 0) {
      await dataSource.manager.insert(Wallet, { userId: user.id, balance });
    }
    return user;
  }

  // A start on the slot grid two days from now, inside a window that opens
  // an hour before and closes three hours after.
  function nextStart(daysAhead = 2): Date {
    const stepMs = settings.slotStepMinutes * MINUTE_MS;
    return new Date(
      Math.ceil((Date.now() + daysAhead * 86_400_000) / stepMs) * stepMs,
    );
  }

  async function createLawyer(
    overrides: Partial<LawyerProfile> = {},
    service: Partial<LawyerService> = {},
  ) {
    const user = await createUser(Role.LAWYER);
    const profile = await dataSource.manager.save(LawyerProfile, {
      userId: user.id,
      verificationStatus: VerificationStatus.APPROVED,
      approvedAt: new Date(),
      ...overrides,
    });
    const offering = await dataSource.manager.save(LawyerService, {
      lawyerProfileId: profile.id,
      practiceAreaId,
      name: 'Tư vấn hợp đồng',
      channel: ServiceChannel.CHAT,
      durationMinutes: DURATION_MINUTES,
      price: PRICE,
      ...service,
    });
    const startAt = nextStart();
    await dataSource.manager.insert(LawyerAvailability, {
      lawyerProfileId: profile.id,
      startAt: new Date(startAt.getTime() - 60 * MINUTE_MS),
      endAt: new Date(startAt.getTime() + 180 * MINUTE_MS),
    });
    return { user, profile, service: offering, startAt };
  }

  async function balanceOf(userId: number): Promise<number> {
    const wallet = await dataSource.manager.findOneBy(Wallet, { userId });
    return wallet?.balance ?? 0;
  }

  async function escrowBalance(): Promise<number> {
    const wallet = await dataSource.manager.findOneByOrFail(Wallet, {
      code: SystemWalletCode.ESCROW,
    });
    return wallet.balance;
  }

  const problemDescription = 'Tôi cần tư vấn về hợp đồng thuê nhà.';

  it('books a time: copies the price, holds the money, logs it and tells the lawyer', async () => {
    const lawyer = await createLawyer();
    const client = await createUser(Role.USER, 1_000_000);
    const escrow = await escrowBalance();

    const result = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription,
    });

    expect(result).toMatchObject({
      mode: 'scheduled',
      status: 'requested',
      settlementStatus: 'held',
      serviceName: 'Tư vấn hợp đồng',
      price: PRICE,
      lawyer: { slug: lawyer.profile.slug, name: 'Luật sư Đặt Lịch' },
    });
    expect(result.endAt.getTime() - result.startAt.getTime()).toBe(
      DURATION_MINUTES * MINUTE_MS,
    );
    // Two days ahead, so the lawyer gets the full response time.
    expect(result.respondBy.getTime()).toBeLessThanOrEqual(
      Date.now() + settings.requestResponseHours * 3_600_000,
    );
    expect(result.respondBy.getTime()).toBeGreaterThan(
      Date.now() + (settings.requestResponseHours - 1) * 3_600_000,
    );

    const row = await dataSource.manager.findOneByOrFail(Consultation, {
      slug: result.slug,
    });
    expect(row.platformFee + row.lawyerEarning).toBe(PRICE);
    expect(row.platformFeePercent).toBe(settings.platformFeePercent);

    expect(await balanceOf(client.id)).toBe(1_000_000 - PRICE);
    expect(await escrowBalance()).toBe(escrow + PRICE);
    const hold = await dataSource.manager.findOneByOrFail(WalletTransaction, {
      idempotencyKey: `consultation:${row.id}:hold`,
      direction: TransactionDirection.DEBIT,
    });
    expect(hold.amount).toBe(PRICE);

    const events = await dataSource.manager.findBy(ConsultationEvent, {
      consultationId: row.id,
    });
    expect(events).toEqual([
      expect.objectContaining({
        type: 'status_changed',
        actorId: client.id,
        metadata: { from: null, to: 'requested' },
      }),
    ]);
    const notifications = await dataSource.manager.findBy(Notification, {
      userId: lawyer.user.id,
    });
    expect(notifications).toEqual([
      expect.objectContaining({
        type: 'consultation_requested',
        data: expect.objectContaining({
          consultationSlug: result.slug,
          clientName: 'Khách Đặt Lịch',
        }) as unknown,
      }),
    ]);
  });

  it('leaves nothing behind when the wallet is short', async () => {
    const lawyer = await createLawyer();
    const client = await createUser(Role.USER, PRICE - 1);

    await expect(
      booking.bookScheduled(client.id, {
        serviceId: lawyer.service.id,
        startAt: lawyer.startAt.toISOString(),
        problemDescription,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(await balanceOf(client.id)).toBe(PRICE - 1);
    expect(
      await dataSource.manager.countBy(Consultation, { userId: client.id }),
    ).toBe(0);
    expect(
      await dataSource.manager.countBy(Notification, {
        userId: lawyer.user.id,
      }),
    ).toBe(0);
  });

  it('refuses times the booking panel would not offer', async () => {
    const lawyer = await createLawyer();
    const client = await createUser(Role.USER, 1_000_000);
    const book = (startAt: Date) =>
      booking.bookScheduled(client.id, {
        serviceId: lawyer.service.id,
        startAt: startAt.toISOString(),
        problemDescription,
      });
    const stepMs = settings.slotStepMinutes * MINUTE_MS;

    // Off the grid, in the past, beyond the horizon.
    await expect(
      book(new Date(lawyer.startAt.getTime() + stepMs / 2)),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      book(new Date(Math.floor(Date.now() / stepMs) * stepMs)),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      book(nextStart(settings.scheduleHorizonDays + 1)),
    ).rejects.toBeInstanceOf(BadRequestException);
    // On the grid but outside the window: before it, and running past its
    // end (the window closes 3 hours after startAt).
    await expect(
      book(new Date(lawyer.startAt.getTime() - 2 * 60 * MINUTE_MS)),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      book(new Date(lawyer.startAt.getTime() + 150 * MINUTE_MS)),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(await balanceOf(client.id)).toBe(1_000_000);
  });

  it('refuses services users cannot book', async () => {
    const client = await createUser(Role.USER, 1_000_000);
    const book = (serviceId: number, startAt: Date) =>
      booking.bookScheduled(client.id, {
        serviceId,
        startAt: startAt.toISOString(),
        problemDescription,
      });

    const pending = await createLawyer({
      verificationStatus: VerificationStatus.PENDING,
    });
    await expect(
      book(pending.service.id, pending.startAt),
    ).rejects.toBeInstanceOf(NotFoundException);

    const switchedOff = await createLawyer({}, { isActive: false });
    await expect(
      book(switchedOff.service.id, switchedOff.startAt),
    ).rejects.toBeInstanceOf(NotFoundException);

    const instantOnly = await createLawyer(
      {},
      { allowScheduled: false, allowInstant: true },
    );
    await expect(
      book(instantOnly.service.id, instantOnly.startAt),
    ).rejects.toBeInstanceOf(BadRequestException);

    const paused = await createLawyer({ isAcceptingRequests: false });
    await expect(
      book(paused.service.id, paused.startAt),
    ).rejects.toBeInstanceOf(BadRequestException);

    const locked = await createLawyer();
    await dataSource.manager.update(
      User,
      { id: locked.user.id },
      { isActive: false },
    );
    await expect(
      book(locked.service.id, locked.startAt),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(await balanceOf(client.id)).toBe(1_000_000);
  });

  it('gives a contested time to exactly one of several clients booking at once', async () => {
    const lawyer = await createLawyer();
    const clients = await Promise.all(
      Array.from({ length: 5 }, () => createUser(Role.USER, 1_000_000)),
    );

    const results = await Promise.allSettled(
      clients.map((client) =>
        booking.bookScheduled(client.id, {
          serviceId: lawyer.service.id,
          // Overlapping, not only equal, starts are refused too.
          startAt: lawyer.startAt.toISOString(),
          problemDescription,
        }),
      ),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(
      results.filter(
        (r) => r.status === 'rejected' && r.reason instanceof ConflictException,
      ),
    ).toHaveLength(4);

    const overlapping = await booking
      .bookScheduled(clients[0].id, {
        serviceId: lawyer.service.id,
        startAt: new Date(
          lawyer.startAt.getTime() + settings.slotStepMinutes * MINUTE_MS,
        ).toISOString(),
        problemDescription,
      })
      .catch((error: unknown) => error);
    expect(overlapping).toBeInstanceOf(ConflictException);

    const paid = await Promise.all(clients.map((c) => balanceOf(c.id)));
    expect(
      paid.filter((balance) => balance === 1_000_000 - PRICE),
    ).toHaveLength(1);
    expect(paid.filter((balance) => balance === 1_000_000)).toHaveLength(4);
  });

  it('keeps one client out of two consultations at the same time', async () => {
    const first = await createLawyer();
    const second = await createLawyer();
    const client = await createUser(Role.USER, 1_000_000);

    await booking.bookScheduled(client.id, {
      serviceId: first.service.id,
      startAt: first.startAt.toISOString(),
      problemDescription,
    });
    const clash = await booking
      .bookScheduled(client.id, {
        serviceId: second.service.id,
        startAt: second.startAt.toISOString(),
        problemDescription,
      })
      .catch((error: unknown) => error);
    expect(clash).toBeInstanceOf(ConflictException);
    expect((clash as ConflictException).message).toBe(
      t('consultation.clientBusy'),
    );
    expect(await balanceOf(client.id)).toBe(1_000_000 - PRICE);
  });
});
