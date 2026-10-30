import { ConflictException, NotFoundException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { LawyerAvailability } from 'src/modules/lawyer/entities/lawyer-availability.entity';
import { LawyerProfile } from 'src/modules/lawyer/entities/lawyer-profile.entity';
import { LawyerAvailabilityService } from 'src/modules/lawyer/lawyer-availability.service';
import { LawyerModule } from 'src/modules/lawyer/lawyer.module';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { SystemWalletCode } from 'src/modules/wallet/enums/wallet.enums';
import { User } from 'src/modules/user/entities/user.entity';
import { DataSource } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  PRICE,
  TestLawyer,
} from './consultation-fixtures';

const BALANCE = 1_000_000;
const REASON = 'Tôi có lịch xét xử đột xuất.';

// A lawyer closing an open window that still has bookings in it
// (LawyerAvailabilityService.forceRemove, phase2-data-model.md §3.1),
// against the real database.
//
//   npm run test:e2e -- availability-force-delete
describe('LawyerAvailabilityService.forceRemove (database)', () => {
  const fixtures = new ConsultationFixtures('force-window-test', [
    LawyerModule,
  ]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let availability: LawyerAvailabilityService;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    availability = fixtures.moduleRef.get(LawyerAvailabilityService);
  });

  afterAll(() => fixtures.cleanUp());

  interface Booked {
    client: User;
    slug: string;
    id: number;
  }

  // A client booking the lawyer `offsetMinutes` after their usual start
  // (the fixture's window runs an hour before to three hours after it).
  async function book(lawyer: TestLawyer, offsetMinutes = 0): Promise<Booked> {
    const client = await fixtures.createUser(Role.USER, BALANCE);
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: new Date(
        lawyer.startAt.getTime() + offsetMinutes * MINUTE_MS,
      ).toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
    });
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    return { client, slug, id };
  }

  const windowOf = (lawyer: TestLawyer) =>
    dataSource.manager.findOneByOrFail(LawyerAvailability, {
      lawyerProfileId: lawyer.profile.id,
    });

  const reload = (id: number) =>
    dataSource.manager.findOneByOrFail(Consultation, { id });

  const notificationsOf = (userId: number) =>
    dataSource.manager.find(Notification, {
      where: { userId },
      order: { id: 'ASC' },
    });

  it('rejects the requests, cancels the accepted bookings, refunds them all and closes the window', async () => {
    const lawyer = await fixtures.createLawyer();
    const request = await book(lawyer);
    const accepted = await book(lawyer, DURATION_MINUTES);
    await lifecycle.accept(lawyer.user.id, accepted.slug);
    const window = await windowOf(lawyer);
    const escrow = await fixtures.systemBalance(SystemWalletCode.ESCROW);

    // A plain delete still refuses.
    await expect(
      availability.remove(lawyer.user.id, window.id),
    ).rejects.toBeInstanceOf(ConflictException);

    const mine = await availability.findMine(lawyer.user.id);
    expect(mine.windows[0].booked).toEqual([
      expect.objectContaining({
        slug: request.slug,
        status: 'requested',
        withdrawable: true,
      }),
      expect.objectContaining({
        slug: accepted.slug,
        status: 'confirmed',
        withdrawable: true,
      }),
    ]);

    const result = await availability.forceRemove(
      lawyer.user.id,
      window.id,
      REASON,
    );
    expect(result.windows).toEqual([]);
    expect(
      await dataSource.manager.countBy(LawyerAvailability, { id: window.id }),
    ).toBe(0);

    expect(await reload(request.id)).toMatchObject({
      status: 'rejected',
      settlementStatus: 'refunded',
      cancelReason: REASON,
    });
    expect(await reload(accepted.id)).toMatchObject({
      status: 'cancelled',
      settlementStatus: 'refunded',
      cancelledById: lawyer.user.id,
      cancelReason: REASON,
    });
    for (const { client } of [request, accepted]) {
      expect(await fixtures.balanceOf(client.id)).toBe(BALANCE);
    }
    expect(await fixtures.systemBalance(SystemWalletCode.ESCROW)).toBe(
      escrow - 2 * PRICE,
    );

    // As if the lawyer had acted on each alone: only the accepted booking
    // counts as a cancellation.
    const profile = await dataSource.manager.findOneByOrFail(LawyerProfile, {
      id: lawyer.profile.id,
    });
    expect(profile.cancelCount).toBe(1);
    expect((await notificationsOf(request.client.id)).at(-1)).toMatchObject({
      type: 'consultation_rejected',
      data: expect.objectContaining({
        amount: PRICE,
        reason: REASON,
      }) as unknown,
    });
    expect((await notificationsOf(accepted.client.id)).at(-1)).toMatchObject({
      type: 'consultation_cancelled',
      data: expect.objectContaining({
        amount: PRICE,
        reason: REASON,
      }) as unknown,
    });
  });

  it('changes nothing while a booking inside is past the cancellation cut-off', async () => {
    const lawyer = await fixtures.createLawyer();
    const request = await book(lawyer);
    const late = await book(lawyer, DURATION_MINUTES);
    await lifecycle.accept(lawyer.user.id, late.slug);
    // Inside the cut-off now: the lawyer couldn't cancel it alone either.
    const startAt = new Date(
      Date.now() + (fixtures.settings.cancelCutoffMinutes - 1) * MINUTE_MS,
    );
    await dataSource.manager.update(Consultation, late.id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    const window = await windowOf(lawyer);
    await dataSource.manager.update(LawyerAvailability, window.id, {
      startAt: new Date(startAt.getTime() - 60 * MINUTE_MS),
    });

    const mine = await availability.findMine(lawyer.user.id);
    expect(
      mine.windows[0].booked.map((item) => [item.slug, item.withdrawable]),
    ).toEqual([
      [late.slug, false],
      [request.slug, true],
    ]);

    await expect(
      availability.forceRemove(lawyer.user.id, window.id, REASON),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(await reload(request.id)).toMatchObject({
      status: 'requested',
      settlementStatus: 'held',
    });
    expect(await reload(late.id)).toMatchObject({ status: 'confirmed' });
    expect(await fixtures.balanceOf(request.client.id)).toBe(BALANCE - PRICE);
    expect(
      await dataSource.manager.countBy(LawyerAvailability, { id: window.id }),
    ).toBe(1);
  });

  it("only closes the lawyer's own window", async () => {
    const lawyer = await fixtures.createLawyer();
    const other = await fixtures.createLawyer();
    await book(lawyer);
    const window = await windowOf(lawyer);
    await expect(
      availability.forceRemove(other.user.id, window.id, REASON),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
