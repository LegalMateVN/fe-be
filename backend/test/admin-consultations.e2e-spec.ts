import { NotFoundException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import {
  AdminConsultationTab,
  QueryAdminConsultationsDto,
} from 'src/modules/consultation/dto/query-consultation.dto';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import {
  ConsultationEventType,
  ConsultationMode,
  ConsultationStatus,
  SettlementStatus,
} from 'src/modules/consultation/enums/consultation.enums';
import { FinanceModule } from 'src/modules/finance/finance.module';
import { FinanceService } from 'src/modules/finance/finance.service';
import { ReportCategory } from 'src/modules/report/enums/report.enums';
import { ReportService } from 'src/modules/report/report.service';
import { User } from 'src/modules/user/entities/user.entity';
import { DataSource } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  PRICE,
  TestLawyer,
} from './consultation-fixtures';

const FUNDS = 1_000_000;

const OUTCOME = {
  summary: 'Đã trao đổi về điều khoản đặt cọc trong hợp đồng thuê nhà.',
  legalBasis: 'Bộ luật Dân sự 2015, Điều 328.',
  recommendations: 'Ký phụ lục ghi rõ mức đặt cọc và điều kiện hoàn cọc.',
};

// The admin's read-only view of every consultation (phase2-data-model.md
// §7, màn tài chính): the list with its filters, the overdue queue — the
// same rule as the count on the finance screen — and one consultation with
// its log and reports.
//
//   npm run test:e2e -- admin-consultations
describe('ConsultationService for admins (database)', () => {
  const fixtures = new ConsultationFixtures('admin-consultations-test', [
    FinanceModule,
  ]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let consultations: ConsultationService;
  let finance: FinanceService;
  let reports: ReportService;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    consultations = fixtures.moduleRef.get(ConsultationService);
    finance = fixtures.moduleRef.get(FinanceService);
    reports = fixtures.moduleRef.get(ReportService);
  });

  afterAll(() => fixtures.cleanUp());

  async function book(lawyer: TestLawyer) {
    const client = await fixtures.createUser(Role.USER, FUNDS);
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
    });
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    return { client, slug, id };
  }

  // Accepted and moved into the past, so its time is up with no outcome.
  async function runOvertime(lawyer: TestLawyer, slug: string, id: number) {
    await lifecycle.accept(lawyer.user.id, slug);
    const startAt = new Date(Date.now() - (DURATION_MINUTES + 5) * MINUTE_MS);
    await dataSource.manager.update(Consultation, id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(id);
  }

  const list = (filters: Partial<QueryAdminConsultationsDto>) =>
    consultations.findAllForAdmin(
      Object.assign(new QueryAdminConsultationsDto(), { limit: 100 }, filters),
    );

  // Searching by the client's email keeps each test to its own rows on a
  // development database full of other consultations.
  const slugsFor = async (
    client: User,
    filters: Partial<QueryAdminConsultationsDto> = {},
  ) =>
    (await list({ search: client.email, ...filters })).items.map(
      (row) => row.slug,
    );

  it('names both sides with their emails and the whole split of the price', async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug } = await book(lawyer);

    const { items } = await list({ search: client.email });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      slug,
      status: ConsultationStatus.REQUESTED,
      settlementStatus: SettlementStatus.HELD,
      price: PRICE,
      platformFee: PRICE / 10,
      lawyerEarning: PRICE - PRICE / 10,
      client: { id: client.id, email: client.email, isDeleted: false },
      lawyer: {
        slug: lawyer.profile.slug,
        email: lawyer.user.email,
        isDeleted: false,
      },
      overdueSince: null,
    });
  });

  it("finds a consultation by the lawyer's email or by its slug", async () => {
    const lawyer = await fixtures.createLawyer();
    const { slug } = await book(lawyer);

    const byLawyer = await list({ search: lawyer.user.email });
    expect(byLawyer.items.map((row) => row.slug)).toEqual([slug]);
    const bySlug = await list({ search: slug.toUpperCase() });
    expect(bySlug.items.map((row) => row.slug)).toEqual([slug]);
  });

  it('filters by status, where the money is and the mode', async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug } = await book(lawyer);
    await lifecycle.reject(lawyer.user.id, slug, null);

    expect(
      await slugsFor(client, { status: ConsultationStatus.REJECTED }),
    ).toEqual([slug]);
    expect(
      await slugsFor(client, { status: ConsultationStatus.REQUESTED }),
    ).toEqual([]);
    expect(
      await slugsFor(client, { settlementStatus: SettlementStatus.REFUNDED }),
    ).toEqual([slug]);
    expect(
      await slugsFor(client, { settlementStatus: SettlementStatus.HELD }),
    ).toEqual([]);
    expect(await slugsFor(client, { mode: ConsultationMode.INSTANT })).toEqual(
      [],
    );
  });

  it('filters by the start date', async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug } = await book(lawyer);

    expect(await slugsFor(client, { from: lawyer.startAt })).toEqual([slug]);
    expect(
      await slugsFor(client, {
        from: new Date(lawyer.startAt.getTime() + MINUTE_MS),
      }),
    ).toEqual([]);
    expect(await slugsFor(client, { to: lawyer.startAt })).toEqual([]);
  });

  it('queues the consultations whose time is up with no outcome, as finance counts them', async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug, id } = await book(lawyer);
    const before = await finance.getSummary();

    await runOvertime(lawyer, slug, id);

    const [row] = (await list({ search: client.email })).items;
    expect(row.status).toBe(ConsultationStatus.IN_PROGRESS);
    expect(row.overdueSince).toEqual(row.endAt);
    expect(
      await slugsFor(client, { tab: AdminConsultationTab.OVERDUE }),
    ).toEqual([slug]);
    const after = await finance.getSummary();
    expect(after.overdueConsultationCount).toBe(
      before.overdueConsultationCount + 1,
    );

    // The outcome takes it off the queue; it stays in the full list.
    await lifecycle.submitSummary(lawyer.user.id, slug, OUTCOME);
    expect(
      await slugsFor(client, { tab: AdminConsultationTab.OVERDUE }),
    ).toEqual([]);
    const [done] = (await list({ search: client.email })).items;
    expect(done).toMatchObject({
      status: ConsultationStatus.COMPLETED,
      settlementStatus: SettlementStatus.RELEASED,
      overdueSince: null,
    });
  });

  it('leads the overdue queue with what ended longest ago', async () => {
    const lawyer = await fixtures.createLawyer();
    const { slug, id } = await book(lawyer);
    await runOvertime(lawyer, slug, id);

    const { items } = await list({ tab: AdminConsultationTab.OVERDUE });
    const endings = items.map((row) => row.endAt.getTime());
    expect(endings).toEqual([...endings].sort((a, b) => a - b));
    expect(items.every((row) => row.overdueSince !== null)).toBe(true);
  });

  it('shows one consultation with its log, outcome and reports', async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug, id } = await book(lawyer);
    await runOvertime(lawyer, slug, id);
    await lifecycle.submitSummary(lawyer.user.id, slug, OUTCOME);
    const dispute = await reports.create(client.id, slug, {
      category: ReportCategory.DISPUTE_REFUND,
      description: 'Luật sư trả lời qua loa, không đúng vấn đề tôi hỏi.',
    });

    const detail = await consultations.findOneForAdmin(slug);
    expect(detail.status).toBe(ConsultationStatus.DISPUTED);
    expect(detail.outcome).toMatchObject(OUTCOME);
    expect(detail.reports).toEqual([
      expect.objectContaining({
        id: dispute.id,
        category: ReportCategory.DISPUTE_REFUND,
      }),
    ]);
    // Oldest first, each with who did it: the client booked, the lawyer
    // accepted, the cron started it, the lawyer completed it, the client
    // disputed it.
    const moves = detail.events
      .filter((event) => event.type === ConsultationEventType.STATUS_CHANGED)
      .map((event) => [event.actor, event.metadata.to]);
    expect(moves).toEqual([
      ['client', ConsultationStatus.REQUESTED],
      ['lawyer', ConsultationStatus.CONFIRMED],
      ['system', ConsultationStatus.IN_PROGRESS],
      ['lawyer', ConsultationStatus.COMPLETED],
      ['client', ConsultationStatus.DISPUTED],
    ]);
  });

  it("keeps a deleted client's consultation, with their name", async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug } = await book(lawyer);
    await dataSource.manager.softDelete(User, client.id);

    const [row] = (await list({ search: client.email })).items;
    expect(row.slug).toBe(slug);
    expect(row.client).toMatchObject({ name: client.name, isDeleted: true });
    await expect(consultations.findOneForAdmin(slug)).resolves.toMatchObject({
      client: { isDeleted: true },
    });
  });

  it('is a 404 for a consultation that does not exist', async () => {
    await expect(
      consultations.findOneForAdmin('00000000-0000-4000-8000-000000000000'),
    ).rejects.toThrow(NotFoundException);
  });
});
