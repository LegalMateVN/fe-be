import { BadRequestException, ConflictException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { ConsultationSchedulerService } from 'src/modules/consultation/consultation-scheduler.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import {
  ConsultationMode,
  ConsultationStatus,
  SettlementStatus,
} from 'src/modules/consultation/enums/consultation.enums';
import { QueryLawyerDirectoryDto } from 'src/modules/lawyer/dto/lawyer-directory.dto';
import { AvailabilityStatus } from 'src/modules/lawyer/enums/lawyer.enums';
import { LawyerDirectoryService } from 'src/modules/lawyer/lawyer-directory.service';
import { LawyerModule } from 'src/modules/lawyer/lawyer.module';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { User } from 'src/modules/user/entities/user.entity';
import { SystemWalletCode } from 'src/modules/wallet/enums/wallet.enums';
import { DataSource } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  PRICE,
  TestLawyer,
} from './consultation-fixtures';

const FUNDS = 1_000_000;
const PROBLEM = 'Công ty vừa cho tôi nghỉ việc, tôi cần hỏi ngay.';

// Step 4c, the instant consultation (phase2-data-model.md §4, "Luồng tư vấn
// ngay"), against the real database: asked only while the lawyer is
// available now and free, it holds the price and the lawyer's next
// duration; accepted, it starts there and then; refused, withdrawn or
// unanswered, the client gets everything back.
//
//   npm run test:e2e -- consultation-instant
describe('Instant consultations (database)', () => {
  const fixtures = new ConsultationFixtures('instant-test', [LawyerModule]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let scheduler: ConsultationSchedulerService;
  let directory: LawyerDirectoryService;
  let instantResponseSeconds: number;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    scheduler = fixtures.moduleRef.get(ConsultationSchedulerService);
    directory = fixtures.moduleRef.get(LawyerDirectoryService);
    instantResponseSeconds = fixtures.settings.instantResponseSeconds;
  });

  afterAll(() => fixtures.cleanUp());

  // A lawyer who is online with "available now" on and an instant service.
  const readyLawyer = () =>
    fixtures.createLawyer(
      { availabilityStatus: AvailabilityStatus.AVAILABLE_NOW },
      { allowInstant: true },
    );

  async function ask(lawyer: TestLawyer, client?: User) {
    const asker = client ?? (await fixtures.createUser(Role.USER, FUNDS));
    const requested = await booking.bookInstant(asker.id, {
      serviceId: lawyer.service.id,
      problemDescription: PROBLEM,
    });
    const row = await dataSource.manager.findOneByOrFail(Consultation, {
      slug: requested.slug,
    });
    return { client: asker, requested, row };
  }

  const reload = (id: number) =>
    dataSource.manager.findOneByOrFail(Consultation, { id });

  const typesOf = async (userId: number) =>
    (
      await dataSource.manager.find(Notification, {
        where: { userId },
        order: { id: 'ASC' },
      })
    ).map((notification) => notification.type);

  // Moves the request's deadline into the past, as if nobody answered.
  const letItRingOut = (id: number) =>
    dataSource.manager.update(Consultation, id, {
      respondBy: new Date(Date.now() - 1000),
    });

  it('holds the price and the next duration, and rings the lawyer', async () => {
    const lawyer = await readyLawyer();
    const escrowBefore = await fixtures.systemBalance(SystemWalletCode.ESCROW);
    const before = Date.now();

    const { client, requested, row } = await ask(lawyer);

    expect(requested).toMatchObject({
      mode: ConsultationMode.INSTANT,
      status: ConsultationStatus.REQUESTED,
      settlementStatus: SettlementStatus.HELD,
      price: PRICE,
    });
    expect(row.startAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(row.endAt.getTime() - row.startAt.getTime()).toBe(
      DURATION_MINUTES * MINUTE_MS,
    );
    expect(row.respondBy.getTime() - row.startAt.getTime()).toBe(
      instantResponseSeconds * 1000,
    );
    expect(row.conversationId).not.toBeNull();
    expect(await fixtures.balanceOf(client.id)).toBe(FUNDS - PRICE);
    expect(await fixtures.systemBalance(SystemWalletCode.ESCROW)).toBe(
      escrowBefore + PRICE,
    );
    expect(await typesOf(lawyer.user.id)).toEqual([
      NotificationType.INSTANT_REQUEST_INCOMING,
    ]);
  });

  it('is refused unless the lawyer is available now with an instant service', async () => {
    const client = await fixtures.createUser(Role.USER, FUNDS);
    const online = await fixtures.createLawyer(
      { availabilityStatus: AvailabilityStatus.ONLINE },
      { allowInstant: true },
    );
    await expect(
      booking.bookInstant(client.id, {
        serviceId: online.service.id,
        problemDescription: PROBLEM,
      }),
    ).rejects.toThrow(ConflictException);

    const scheduledOnly = await fixtures.createLawyer({
      availabilityStatus: AvailabilityStatus.AVAILABLE_NOW,
    });
    await expect(
      booking.bookInstant(client.id, {
        serviceId: scheduledOnly.service.id,
        problemDescription: PROBLEM,
      }),
    ).rejects.toThrow(BadRequestException);
    // Nothing was held for either.
    expect(await fixtures.balanceOf(client.id)).toBe(FUNDS);
  });

  it('keeps a second client off a lawyer whose request is still ringing', async () => {
    const lawyer = await readyLawyer();
    await ask(lawyer);
    const other = await fixtures.createUser(Role.USER, FUNDS);

    await expect(ask(lawyer, other)).rejects.toThrow(
      new ConflictException(
        'Luật sư đang bận với một buổi tư vấn khác, vui lòng thử lại sau hoặc chọn luật sư khác',
      ),
    );
    expect(await fixtures.balanceOf(other.id)).toBe(FUNDS);
  });

  it('rolls everything back when the client cannot pay', async () => {
    const lawyer = await readyLawyer();
    const poor = await fixtures.createUser(Role.USER, PRICE - 1);

    await expect(ask(lawyer, poor)).rejects.toThrow(BadRequestException);
    expect(
      await dataSource.manager.countBy(Consultation, { userId: poor.id }),
    ).toBe(0);
    expect(await typesOf(lawyer.user.id)).toEqual([]);
  });

  it('starts at the acceptance, and the lawyer shows as busy', async () => {
    const lawyer = await readyLawyer();
    const { client, row } = await ask(lawyer);
    // As if the lawyer answered a minute in.
    await dataSource.manager.update(Consultation, row.id, {
      startAt: new Date(row.startAt.getTime() - MINUTE_MS),
      endAt: new Date(row.endAt.getTime() - MINUTE_MS),
    });

    const acceptedAt = Date.now();
    await lifecycle.accept(lawyer.user.id, row.slug);

    const started = await reload(row.id);
    expect(started.status).toBe(ConsultationStatus.IN_PROGRESS);
    expect(started.startAt.getTime()).toBeGreaterThanOrEqual(acceptedAt - 1000);
    expect(started.endAt.getTime() - started.startAt.getTime()).toBe(
      DURATION_MINUTES * MINUTE_MS,
    );
    expect(await typesOf(client.id)).toEqual([
      NotificationType.CONSULTATION_STARTED,
    ]);

    const profile = await directory.findProfile(lawyer.profile.slug);
    expect(profile.availabilityStatus).toBe(AvailabilityStatus.BUSY);
    // And nobody else can ask them meanwhile.
    await expect(ask(lawyer)).rejects.toThrow(ConflictException);
  });

  it('cannot be accepted once it has rung out, and the quick run refunds it', async () => {
    const lawyer = await readyLawyer();
    const { client, row } = await ask(lawyer);
    await letItRingOut(row.id);

    await expect(lifecycle.accept(lawyer.user.id, row.slug)).rejects.toThrow(
      ConflictException,
    );
    await scheduler.expireInstant();

    const expired = await reload(row.id);
    expect(expired.status).toBe(ConsultationStatus.EXPIRED);
    expect(expired.settlementStatus).toBe(SettlementStatus.REFUNDED);
    expect(await fixtures.balanceOf(client.id)).toBe(FUNDS);
    expect(await typesOf(client.id)).toEqual([
      NotificationType.CONSULTATION_EXPIRED,
    ]);
  });

  it('refunds a request the lawyer turns down', async () => {
    const lawyer = await readyLawyer();
    const { client, row } = await ask(lawyer);

    await lifecycle.reject(lawyer.user.id, row.slug, 'Tôi đang có việc gấp');

    expect((await reload(row.id)).status).toBe(ConsultationStatus.REJECTED);
    expect(await fixtures.balanceOf(client.id)).toBe(FUNDS);
  });

  it('lets the client withdraw it until the lawyer accepts', async () => {
    const lawyer = await readyLawyer();
    const { client, row } = await ask(lawyer);

    await lifecycle.cancel('client', client.id, row.slug, null);
    expect((await reload(row.id)).status).toBe(ConsultationStatus.CANCELLED);
    expect(await fixtures.balanceOf(client.id)).toBe(FUNDS);

    // Once it has started there is no withdrawing it.
    const second = await ask(lawyer);
    await lifecycle.accept(lawyer.user.id, second.row.slug);
    await expect(
      lifecycle.cancel('client', second.client.id, second.row.slug, null),
    ).rejects.toThrow(ConflictException);
  });

  it('is refused when the lawyer has a booking inside the new span', async () => {
    const lawyer = await readyLawyer();
    const { row } = await ask(lawyer);
    // Asked a while ago; a booking of the lawyer's now begins where the
    // request's span ends, so accepting now would run into it.
    const askedAt = new Date(row.startAt.getTime() - 5 * MINUTE_MS);
    const askedEnd = new Date(askedAt.getTime() + DURATION_MINUTES * MINUTE_MS);
    await dataSource.manager.update(Consultation, row.id, {
      startAt: askedAt,
      endAt: askedEnd,
    });
    const other = await fixtures.createUser(Role.USER);
    // Inserted directly as already refunded money-wise, so cleaning up
    // has nothing to give back.
    await dataSource.manager.save(Consultation, {
      ...row,
      id: undefined,
      slug: undefined,
      userId: other.id,
      mode: ConsultationMode.SCHEDULED,
      startAt: askedEnd,
      endAt: new Date(askedEnd.getTime() + DURATION_MINUTES * MINUTE_MS),
      status: ConsultationStatus.CONFIRMED,
      settlementStatus: SettlementStatus.REFUNDED,
    });

    await expect(lifecycle.accept(lawyer.user.id, row.slug)).rejects.toThrow(
      new ConflictException(
        'Bạn có lịch hẹn khác trong khoảng thời gian của buổi tư vấn này, không nhận được',
      ),
    );
    expect((await reload(row.id)).status).toBe(ConsultationStatus.REQUESTED);
  });

  it('lists the lawyers who can be asked now', async () => {
    const ready = await readyLawyer();
    const scheduledOnly = await fixtures.createLawyer({
      availabilityStatus: AvailabilityStatus.AVAILABLE_NOW,
    });
    const slugs = async () => {
      const { items } = await directory.findAll(
        Object.assign(new QueryLawyerDirectoryDto(), {
          availableNow: true,
          search: 'Luật sư Kiểm Thử',
          limit: 100,
        }),
      );
      return items.map((item) => item.slug);
    };

    expect(await slugs()).toContain(ready.profile.slug);
    expect(await slugs()).not.toContain(scheduledOnly.profile.slug);

    // In a consultation: busy, so off the list.
    const { row } = await ask(ready);
    await lifecycle.accept(ready.user.id, row.slug);
    expect(await slugs()).not.toContain(ready.profile.slug);

    // Its room closed (§4, "Kết thúc"): free again, though the outcome is
    // still to write — listed, shown as available, and can be asked.
    const grace = fixtures.settings.roomGraceMinutes;
    const endAt = new Date(Date.now() - (grace + 1) * MINUTE_MS);
    await dataSource.manager.update(Consultation, row.id, {
      startAt: new Date(endAt.getTime() - DURATION_MINUTES * MINUTE_MS),
      endAt,
    });
    expect((await reload(row.id)).status).toBe(ConsultationStatus.IN_PROGRESS);
    expect(await slugs()).toContain(ready.profile.slug);
    const profile = await directory.findProfile(ready.profile.slug);
    expect(profile.availabilityStatus).toBe(AvailabilityStatus.AVAILABLE_NOW);
    await expect(ask(ready)).resolves.toBeDefined();
  });
});
