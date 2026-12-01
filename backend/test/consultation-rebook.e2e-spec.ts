import { ConflictException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { t } from 'src/i18n/messages';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import {
  ConsultationMode,
  ConsultationStatus,
} from 'src/modules/consultation/enums/consultation.enums';
import { LawyerProfile } from 'src/modules/lawyer/entities/lawyer-profile.entity';
import { LawyerService } from 'src/modules/lawyer/entities/lawyer-service.entity';
import {
  AvailabilityStatus,
  VerificationStatus,
} from 'src/modules/lawyer/enums/lawyer.enums';
import { User } from 'src/modules/user/entities/user.entity';
import { DataSource } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  TestLawyer,
} from './consultation-fixtures';

const PROBLEM = 'Tôi cần tư vấn về hợp đồng thuê nhà.';
const OUTCOME = {
  summary: 'Đã trao đổi về hợp đồng thuê nhà.',
  legalBasis: 'Điều 472 Bộ luật Dân sự 2015.',
  recommendations: 'Gửi văn bản yêu cầu chủ nhà trả lại tiền cọc.',
};

// The "book again" hint on a finished consultation (ConsultationService
// .findOneForClient → rebook), against the real database. Consultations are
// taken to `completed` through the real lifecycle with their dates moved
// into the past, the way review.e2e-spec.ts does it.
//
//   npm run test:e2e -- consultation-rebook
describe('Rebooking the same lawyer (database)', () => {
  const fixtures = new ConsultationFixtures('rebook-test');
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let consultations: ConsultationService;

  beforeAll(async () => {
    await fixtures.init();
    ({ dataSource } = fixtures);
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    consultations = fixtures.moduleRef.get(ConsultationService);
  });

  afterAll(() => fixtures.cleanUp());

  // A booked consultation, taken to `completed` unless asked otherwise.
  async function consultation(
    options: { lawyer?: TestLawyer; complete?: boolean } = {},
  ): Promise<{ lawyer: TestLawyer; client: User; slug: string }> {
    const lawyer = options.lawyer ?? (await fixtures.createLawyer());
    const client = await fixtures.createUser(Role.USER, 1_000_000);
    // Earlier consultations of a shared lawyer were moved into the past, so
    // the same open time is free again; their past times must differ.
    const taken = await dataSource.manager.countBy(Consultation, {
      lawyerProfileId: lawyer.profile.id,
    });
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: PROBLEM,
    });
    if (options.complete !== false) {
      await lifecycle.accept(lawyer.user.id, slug);
      const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
        slug,
      });
      const pastStart = new Date(
        Date.now() - (taken + 2) * DURATION_MINUTES * MINUTE_MS * 2,
      );
      await dataSource.manager.update(Consultation, id, {
        startAt: pastStart,
        endAt: new Date(pastStart.getTime() + DURATION_MINUTES * MINUTE_MS),
      });
      await lifecycle.start(id);
      await lifecycle.submitSummary(lawyer.user.id, slug, OUTCOME);
    }
    return { lawyer, client, slug };
  }

  const rebookOf = async (clientId: number, slug: string) =>
    (await consultations.findOneForClient(clientId, slug)).rebook;

  it('offers the package the finished consultation used', async () => {
    const { lawyer, client, slug } = await consultation();
    expect(await rebookOf(client.id, slug)).toEqual({
      serviceId: lawyer.service.id,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: null,
    });
  });

  it('says nothing while the consultation is still live', async () => {
    const { lawyer, client, slug } = await consultation({ complete: false });
    expect(await rebookOf(client.id, slug)).toBeNull();
    // Accepted, and in progress, are live too: the room is the place to
    // write, so there is nothing to book again yet.
    await lifecycle.accept(lawyer.user.id, slug);
    expect(await rebookOf(client.id, slug)).toBeNull();
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    await dataSource.manager.update(Consultation, id, {
      startAt: new Date(Date.now() - MINUTE_MS),
      endAt: new Date(Date.now() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(id);
    expect(await rebookOf(client.id, slug)).toBeNull();
  });

  it('says nothing on a disputed consultation', async () => {
    const { client, slug } = await consultation();
    await dataSource.manager.update(
      Consultation,
      { slug },
      { status: ConsultationStatus.DISPUTED },
    );
    expect(await rebookOf(client.id, slug)).toBeNull();
  });

  it('offers it on a consultation the lawyer rejected', async () => {
    const { lawyer, client, slug } = await consultation({ complete: false });
    await lifecycle.reject(lawyer.user.id, slug, 'Trùng lịch cá nhân.');
    expect(await rebookOf(client.id, slug)).toEqual({
      serviceId: lawyer.service.id,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: null,
    });
  });

  it('refuses a lawyer who stopped taking requests', async () => {
    const { lawyer, client, slug } = await consultation();
    await dataSource.manager.update(LawyerProfile, lawyer.profile.id, {
      isAcceptingRequests: false,
    });
    expect(await rebookOf(client.id, slug)).toEqual({
      serviceId: null,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: 'lawyer_unavailable',
    });
    await dataSource.manager.update(LawyerProfile, lawyer.profile.id, {
      isAcceptingRequests: true,
    });
  });

  it('refuses a lawyer whose approval was taken away', async () => {
    const { lawyer, client, slug } = await consultation();
    await dataSource.manager.update(LawyerProfile, lawyer.profile.id, {
      verificationStatus: VerificationStatus.REJECTED,
    });
    expect(await rebookOf(client.id, slug)).toEqual({
      serviceId: null,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: 'lawyer_unavailable',
    });
  });

  it('refuses a lawyer whose account was locked', async () => {
    const { lawyer, client, slug } = await consultation();
    await dataSource.manager.update(User, lawyer.user.id, { isActive: false });
    expect(await rebookOf(client.id, slug)).toEqual({
      serviceId: null,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: 'lawyer_unavailable',
    });
  });

  it('leaves the package to the panel when that one was retired', async () => {
    const { lawyer, client, slug } = await consultation();
    // Another package stays on offer, so the lawyer can still be hired.
    await dataSource.manager.save(LawyerService, {
      lawyerProfileId: lawyer.profile.id,
      practiceAreaId: lawyer.service.practiceAreaId,
      name: 'Tư vấn thừa kế',
      price: lawyer.service.price,
      durationMinutes: lawyer.service.durationMinutes,
    });
    await dataSource.manager.update(LawyerService, lawyer.service.id, {
      isActive: false,
    });
    expect(await rebookOf(client.id, slug)).toEqual({
      serviceId: null,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: null,
    });
  });

  it('refuses a lawyer with no package left on offer', async () => {
    const { lawyer, client, slug } = await consultation();
    await dataSource.manager.update(
      LawyerService,
      { lawyerProfileId: lawyer.profile.id },
      { isActive: false },
    );
    expect(await rebookOf(client.id, slug)).toEqual({
      serviceId: null,
      mode: ConsultationMode.SCHEDULED,
      blockedReason: 'no_service',
    });
  });

  // A finished instant consultation of a lawyer who is online with
  // "available now" on and a package that takes instant requests.
  async function finishedInstant(): Promise<{
    lawyer: TestLawyer;
    client: User;
    slug: string;
  }> {
    const lawyer = await fixtures.createLawyer(
      { availabilityStatus: AvailabilityStatus.AVAILABLE_NOW },
      { allowInstant: true },
    );
    const client = await fixtures.createUser(Role.USER, 1_000_000);
    const { slug } = await booking.bookInstant(client.id, {
      serviceId: lawyer.service.id,
      problemDescription: PROBLEM,
    });
    await lifecycle.accept(lawyer.user.id, slug);
    await lifecycle.submitSummary(lawyer.user.id, slug, OUTCOME);
    return { lawyer, client, slug };
  }

  it('opens the instant half again when the lawyer is free right now', async () => {
    const { lawyer, client, slug } = await finishedInstant();
    expect(await rebookOf(client.id, slug)).toEqual({
      serviceId: lawyer.service.id,
      mode: ConsultationMode.INSTANT,
      blockedReason: null,
    });
  });

  it('falls back to scheduling when the lawyer went offline', async () => {
    const { lawyer, client, slug } = await finishedInstant();
    await dataSource.manager.update(LawyerProfile, lawyer.profile.id, {
      availabilityStatus: AvailabilityStatus.OFFLINE,
    });
    expect(await rebookOf(client.id, slug)).toMatchObject({
      mode: ConsultationMode.SCHEDULED,
      blockedReason: null,
    });
  });

  it('falls back to scheduling while the lawyer is busy in another consultation', async () => {
    const { lawyer, client, slug } = await finishedInstant();
    // `busy` is derived, not stored: the lawyer is still "available now".
    const other = await fixtures.createUser(Role.USER, 1_000_000);
    const live = await booking.bookInstant(other.id, {
      serviceId: lawyer.service.id,
      problemDescription: 'Một khách khác đang tư vấn.',
    });
    await lifecycle.accept(lawyer.user.id, live.slug);
    expect(await rebookOf(client.id, slug)).toMatchObject({
      mode: ConsultationMode.SCHEDULED,
      blockedReason: null,
    });
  });

  it('books the same lawyer again on a free time', async () => {
    const { lawyer, client, slug } = await consultation();
    const rebook = await rebookOf(client.id, slug);
    const again = await booking.bookScheduled(client.id, {
      serviceId: rebook!.serviceId!,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Lần này tôi cần tư vấn tiếp về tiền cọc.',
    });
    expect(again).toMatchObject({
      status: ConsultationStatus.REQUESTED,
      serviceName: lawyer.service.name,
    });
    expect(again.slug).not.toBe(slug);
  });

  it('refuses a time the client is already busy at, with another lawyer', async () => {
    const other = await fixtures.createLawyer();
    const { lawyer, client, slug } = await consultation();
    const rebook = await rebookOf(client.id, slug);
    // The client fills that hour with a different lawyer first.
    await booking.bookScheduled(client.id, {
      serviceId: other.service.id,
      startAt: other.startAt.toISOString(),
      problemDescription: 'Việc khác, cùng giờ.',
    });
    await expect(
      booking.bookScheduled(client.id, {
        serviceId: rebook!.serviceId!,
        startAt: lawyer.startAt.toISOString(),
        problemDescription: 'Tư vấn tiếp, nhưng trùng giờ.',
      }),
    ).rejects.toThrow(new ConflictException(t('consultation.clientBusy')));
  });
});
