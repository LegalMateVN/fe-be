import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { t } from 'src/i18n/messages';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationEvent } from 'src/modules/consultation/entities/consultation-event.entity';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { VerificationStatus } from 'src/modules/lawyer/enums/lawyer.enums';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { PlatformSetting } from 'src/modules/platform-settings/entities/platform-setting.entity';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import {
  SystemWalletCode,
  TransactionDirection,
} from 'src/modules/wallet/enums/wallet.enums';
import { DataSource } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  PRICE,
} from './consultation-fixtures';

// ConsultationBookingService against the real database (see
// ConsultationFixtures for the setup and the clean-up).
//
//   npm run test:e2e -- consultation-booking
describe('ConsultationBookingService (database)', () => {
  const fixtures = new ConsultationFixtures('booking-test');
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let settings: PlatformSetting;

  beforeAll(async () => {
    await fixtures.init();
    ({ dataSource, settings } = fixtures);
    booking = fixtures.moduleRef.get(ConsultationBookingService);
  });

  afterAll(() => fixtures.cleanUp());

  const createUser = (role: Role, balance?: number) =>
    fixtures.createUser(role, balance);
  const createLawyer = (
    ...args: Parameters<ConsultationFixtures['createLawyer']>
  ) => fixtures.createLawyer(...args);
  const nextStart = (daysAhead?: number) => fixtures.nextStart(daysAhead);
  const balanceOf = (userId: number) => fixtures.balanceOf(userId);
  const escrowBalance = () => fixtures.systemBalance(SystemWalletCode.ESCROW);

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
      lawyer: { slug: lawyer.profile.slug, name: 'Luật sư Kiểm Thử' },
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
          clientName: 'Khách Kiểm Thử',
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
