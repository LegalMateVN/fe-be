import { Role } from 'src/global/globalEnum';
import { AdminAssistantDataService } from 'src/modules/assistant-data/admin-assistant-data.service';
import { AssistantDataModule } from 'src/modules/assistant-data/assistant-data.module';
import { vietnamDate } from 'src/modules/assistant-data/assistant-data.rules';
import {
  FinanceQueryDto,
  TopLawyersQueryDto,
} from 'src/modules/assistant-data/dto/admin-assistant-data.dto';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { FinanceService } from 'src/modules/finance/finance.service';
import { VerificationStatus } from 'src/modules/lawyer/enums/lawyer.enums';
import { PracticeArea } from 'src/modules/practice-area/entities/practice-area.entity';
import { QuestionStatsService } from 'src/modules/question-stats/question-stats.service';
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
const FEE = PRICE / 10;
const EARNING = PRICE - FEE;

// What the AI assistant reads for an admin (staff-ai-assistant.md §11),
// against the real database. The figures are platform-wide and the local
// database has demo data, so each test measures what its own booking
// changed (before/after) instead of absolute totals; and every figure must
// be the one the admin screen it links to shows.
//
//   npm run test:e2e -- admin-assistant-data
describe('AdminAssistantDataService (database)', () => {
  const fixtures = new ConsultationFixtures('admin-assistant-data-test', [
    AssistantDataModule,
  ]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let data: AdminAssistantDataService;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    data = fixtures.moduleRef.get(AdminAssistantDataService);
  });

  afterAll(() => fixtures.cleanUp());

  const dto = <T extends object>(type: new () => T, values: Partial<T>) =>
    Object.assign(new type(), values);
  const today = () => ({
    from: vietnamDate(new Date()),
    to: vietnamDate(new Date()),
  });

  async function book(lawyer: TestLawyer) {
    const client = await fixtures.createUser(Role.USER, FUNDS);
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Công ty nợ lương ba tháng rồi nghỉ việc.',
    });
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    return { client, slug, id };
  }

  // Accepted, moved into the past and started: its time is up.
  async function runOut(lawyer: TestLawyer, slug: string, id: number) {
    await lifecycle.accept(lawyer.user.id, slug);
    const startAt = new Date(Date.now() - (DURATION_MINUTES + 5) * MINUTE_MS);
    await dataSource.manager.update(Consultation, id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(id);
  }

  it('counts a completed consultation the way the screens do', async () => {
    const lawyer = await fixtures.createLawyer();
    const area = await dataSource.manager.findOneByOrFail(PracticeArea, {
      id: lawyer.service.practiceAreaId,
    });
    const financeQuery = dto(FinanceQueryDto, { ...today(), groupBy: 'day' });
    const [overviewBefore, financeBefore, areasBefore] = await Promise.all([
      data.overview(today().from, today().to, new Date()),
      data.finance(financeQuery, new Date()),
      data.areas(1, new Date()),
    ]);

    const { client, slug, id } = await book(lawyer);
    await runOut(lawyer, slug, id);
    await lifecycle.submitSummary(lawyer.user.id, slug, {
      summary: 'Hướng dẫn gửi đơn tới phòng lao động.',
      legalBasis: 'Bộ luật Lao động 2019.',
      recommendations: 'Giữ lại bảng lương và hợp đồng.',
    });

    const overview = await data.overview(today().from, today().to, new Date());
    expect(
      overview.consultationsBooked.total -
        overviewBefore.consultationsBooked.total,
    ).toBe(1);
    expect(overview.consultationsBooked.byCurrentStatus.completed).toBe(
      (overviewBefore.consultationsBooked.byCurrentStatus.completed ?? 0) + 1,
    );
    expect(overview.newAccounts.clients).toBe(
      overviewBefore.newAccounts.clients + 1,
    );

    // The money: held at booking, released minus the fee at the end, and
    // "now" is exactly the finance screen.
    const finance = await data.finance(financeQuery, new Date());
    expect(finance.inRange.booked - financeBefore.inRange.booked).toBe(PRICE);
    expect(
      finance.inRange.releasedToLawyers -
        financeBefore.inRange.releasedToLawyers,
    ).toBe(EARNING);
    expect(
      finance.inRange.platformFee - financeBefore.inRange.platformFee,
    ).toBe(FEE);
    expect(finance.periods.map((row) => row.period)).toContain(
      vietnamDate(new Date()),
    );
    expect(finance.now).toEqual(
      await fixtures.moduleRef.get(FinanceService).getSummary(),
    );

    const byEarnings = await data.topLawyers(
      dto(TopLawyersQueryDto, { ...today(), limit: 50 }),
      new Date(),
    );
    expect(
      byEarnings.items.find(
        (row) => row.link === `/admin/lawyers/${lawyer.profile.id}`,
      ),
    ).toMatchObject({ lawyer: lawyer.user.name, value: EARNING });
    const byCount = await data.topLawyers(
      dto(TopLawyersQueryDto, {
        ...today(),
        metric: 'consultations',
        limit: 50,
      }),
      new Date(),
    );
    expect(
      byCount.items.find(
        (row) => row.link === `/admin/lawyers/${lawyer.profile.id}`,
      )?.value,
    ).toBe(1);

    const areas = await data.areas(1, new Date());
    const row = (result: typeof areas) =>
      result.items.find((item) => item.area === area.name);
    expect(row(areas)?.consultationsBooked).toBe(
      (row(areasBefore)?.consultationsBooked ?? 0) + 1,
    );

    // One consultation, as its admin page shows it.
    const detail = await data.consultation(slug);
    expect(detail).toMatchObject({
      client: client.name,
      lawyer: lawyer.user.name,
      status: 'completed',
      price: PRICE,
      platformFee: FEE,
      lawyerEarning: EARNING,
      link: `/admin/consultations/${slug}`,
    });
    expect(detail.outcome?.summary).toContain('phòng lao động');
    expect(detail.events.length).toBeGreaterThan(0);

    // The two accounts, found by email.
    const [asClient] = (await data.users(client.email.toUpperCase())).items;
    expect(asClient).toMatchObject({
      name: client.name,
      role: Role.USER,
      consultationsAsClient: 1,
      wallet: { balance: FUNDS - PRICE, pending: 0 },
      lawyer: null,
      link: '/admin/users',
    });
    const [asLawyer] = (await data.users(lawyer.user.email)).items;
    expect(asLawyer).toMatchObject({
      role: Role.LAWYER,
      wallet: { pending: EARNING },
      lawyer: {
        verificationStatus: VerificationStatus.APPROVED,
        consultations: 1,
      },
      link: `/admin/lawyers/${lawyer.profile.id}`,
    });
  });

  it('leaves deleted lawyers out of the rankings', async () => {
    const lawyer = await fixtures.createLawyer();
    const { slug, id } = await book(lawyer);
    await runOut(lawyer, slug, id);
    await lifecycle.submitSummary(lawyer.user.id, slug, {
      summary: 'Đã tư vấn.',
      legalBasis: 'Bộ luật Lao động 2019.',
      recommendations: 'Không.',
    });
    const ranked = async () =>
      (
        await Promise.all(
          (['earnings', 'consultations'] as const).map((metric) =>
            data.topLawyers(
              dto(TopLawyersQueryDto, { ...today(), metric, limit: 50 }),
              new Date(),
            ),
          ),
        )
      ).map((result) => result.items.map((item) => item.link));
    const link = `/admin/lawyers/${lawyer.profile.id}`;
    expect((await ranked()).map((links) => links.includes(link))).toEqual([
      true,
      true,
    ]);

    await dataSource.manager.softDelete(User, lawyer.user.id);

    expect((await ranked()).map((links) => links.includes(link))).toEqual([
      false,
      false,
    ]);
  });

  it('lists what is waiting for an admin', async () => {
    const before = await data.pending(new Date());
    const lawyer = await fixtures.createLawyer();
    const { slug, id } = await book(lawyer);
    await runOut(lawyer, slug, id);
    await fixtures.createLawyer({
      verificationStatus: VerificationStatus.PENDING,
      approvedAt: null,
      submittedAt: new Date(),
    });

    const after = await data.pending(new Date());

    expect(after.lawyerProfiles.count).toBe(before.lawyerProfiles.count + 1);
    expect(after.overdueConsultations.count).toBe(
      before.overdueConsultations.count + 1,
    );
    expect(after.overdueConsultations.heldAmount).toBe(
      before.overdueConsultations.heldAmount + PRICE,
    );
    expect(after.overdueConsultations.link).toBe(
      '/admin/consultations?tab=overdue',
    );
  });

  it('finds an account by part of its name, deleted ones too', async () => {
    const user = await fixtures.createUser(Role.USER);
    const name = `Khách Tra Cứu ${user.id}`;
    await dataSource.manager.update(User, user.id, { name });
    await dataSource.manager.softDelete(User, user.id);

    const result = await data.users(`Tra Cứu ${user.id}`);

    expect(result.items).toHaveLength(1);
    expect(result.items[0].name).toBe(name);
    expect(result.items[0].deletedAt).not.toBeNull();
    // A pattern character is matched as itself, not as a wildcard.
    expect((await data.users('%%')).items).toEqual([]);
  });

  it('agrees with the question statistics and the document library', async () => {
    const questions = await data.questions(30);
    const stats = await fixtures.moduleRef
      .get(QuestionStatsService)
      .getStats(30);
    expect(questions.questions).toBe(stats.questions);
    expect(questions.link).toBe('/admin/questions');

    const documents = await data.documents();
    expect(documents.total).toBe(
      Object.values(documents.byIngestionStatus).reduce((a, b) => a + b, 0),
    );
  });
});
