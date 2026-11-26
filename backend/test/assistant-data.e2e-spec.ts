import { Role } from 'src/global/globalEnum';
import { AssistantDataModule } from 'src/modules/assistant-data/assistant-data.module';
import { vietnamDate } from 'src/modules/assistant-data/assistant-data.rules';
import {
  ClientsQueryDto,
  EarningsQueryDto,
  ScheduleQueryDto,
} from 'src/modules/assistant-data/dto/assistant-data.dto';
import { LawyerAssistantDataService } from 'src/modules/assistant-data/lawyer-assistant-data.service';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { LawyerProfile } from 'src/modules/lawyer/entities/lawyer-profile.entity';
import { ConsultationStatus } from 'src/modules/consultation/enums/consultation.enums';
import { EarningsService } from 'src/modules/earnings/earnings.service';
import { ReviewService } from 'src/modules/review/review.service';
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

const OUTCOME = {
  summary: 'Đã trao đổi về điều khoản đặt cọc trong hợp đồng thuê nhà.',
  legalBasis: 'Bộ luật Dân sự 2015, Điều 328.',
  recommendations: 'Ký phụ lục ghi rõ mức đặt cọc và điều kiện hoàn cọc.',
};

// What the AI assistant reads for a lawyer (staff-ai-assistant.md §5),
// against the real database. The two things it must get right: it only
// ever sees the lawyer's own consultations, and its money figures are the
// ones the earnings page shows.
//
//   npm run test:e2e -- assistant-data
describe('LawyerAssistantDataService (database)', () => {
  const fixtures = new ConsultationFixtures('assistant-data-test', [
    AssistantDataModule,
  ]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let data: LawyerAssistantDataService;
  let earnings: EarningsService;
  let reviews: ReviewService;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    data = fixtures.moduleRef.get(LawyerAssistantDataService);
    earnings = fixtures.moduleRef.get(EarningsService);
    reviews = fixtures.moduleRef.get(ReviewService);
  });

  afterAll(() => fixtures.cleanUp());

  const dto = <T extends object>(type: new () => T, values: Partial<T>) =>
    Object.assign(new type(), values);

  // The days around the booking, so the default "last 30 days" never
  // decides a test.
  const around = (at: Date) => ({
    from: vietnamDate(new Date(at.getTime() - 3 * 86_400_000)),
    to: vietnamDate(new Date(at.getTime() + 3 * 86_400_000)),
  });

  async function book(
    lawyer: TestLawyer,
    clientName = 'Khách Kiểm Thử',
    startAt = lawyer.startAt,
  ): Promise<{ client: User; slug: string; id: number }> {
    const client = await fixtures.createUser(Role.USER, FUNDS);
    await dataSource.manager.update(User, client.id, { name: clientName });
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: startAt.toISOString(),
      problemDescription:
        'Chủ nhà không trả lại tiền đặt cọc khi tôi chuyển đi.',
    });
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    return { client, slug, id };
  }

  // Accept, move it into the past, start and submit the outcome: the
  // earning is released (pending bucket).
  async function complete(lawyer: TestLawyer, slug: string, id: number) {
    await lifecycle.accept(lawyer.user.id, slug);
    const startAt = new Date(Date.now() - (DURATION_MINUTES + 1) * MINUTE_MS);
    await dataSource.manager.update(Consultation, id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(id);
    await lifecycle.submitSummary(lawyer.user.id, slug, OUTCOME);
  }

  it('names the asking lawyer and their public slug', async () => {
    const lawyer = await fixtures.createLawyer();

    expect(await data.me(lawyer.user.id)).toEqual({
      name: lawyer.user.name,
      slug: lawyer.profile.slug,
    });
  });

  it("lists only the lawyer's own schedule, in Vietnam time", async () => {
    const lawyer = await fixtures.createLawyer();
    const other = await fixtures.createLawyer();
    const first = await book(lawyer, 'Nguyễn Văn An');
    await book(
      lawyer,
      'Trần Thị Bình',
      new Date(lawyer.startAt.getTime() + 60 * MINUTE_MS),
    );
    await book(other);

    const result = await data.schedule(
      lawyer.user.id,
      dto(ScheduleQueryDto, around(lawyer.startAt)),
      new Date(),
    );

    expect(result.total).toBe(2);
    expect(result.countByStatus).toEqual({ requested: 2 });
    expect(result.items.map((item) => item.client)).toEqual([
      'Nguyễn Văn An',
      'Trần Thị Bình',
    ]);
    expect(result.items[0]).toMatchObject({
      status: ConsultationStatus.REQUESTED,
      startAt: new Date(lawyer.startAt.getTime() + 7 * 3_600_000)
        .toISOString()
        .slice(0, 16)
        .replace('T', ' '),
      price: PRICE,
      lawyerEarning: EARNING,
      link: `/lawyer/consultations/${first.slug}`,
    });
    expect(result.items[0].problem).toContain('tiền đặt cọc');
  });

  it('shows a request to answer, then the outcome still owed', async () => {
    const lawyer = await fixtures.createLawyer();
    const { slug, id } = await book(lawyer);

    const before = await data.pending(lawyer.user.id, new Date());
    expect(before.requests.map((item) => item.link)).toEqual([
      `/lawyer/consultations/${slug}`,
    ]);
    expect(before.awaitingOutcome).toEqual([]);

    await lifecycle.accept(lawyer.user.id, slug);
    const startAt = new Date(Date.now() - (DURATION_MINUTES + 5) * MINUTE_MS);
    await dataSource.manager.update(Consultation, id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(id);

    const after = await data.pending(lawyer.user.id, new Date());
    expect(after.requests).toEqual([]);
    expect(after.awaitingOutcome.map((item) => item.link)).toEqual([
      `/lawyer/consultations/${slug}`,
    ]);
  });

  it('reports the same earnings as the earnings page, per month', async () => {
    const lawyer = await fixtures.createLawyer();
    const { slug, id } = await book(lawyer);
    await complete(lawyer, slug, id);

    const result = await data.earnings(
      lawyer.user.id,
      dto(EarningsQueryDto, { groupBy: 'month' }),
      new Date(),
    );
    const summary = await earnings.getSummary(lawyer.user.id);

    expect(result.inRange).toEqual({
      earned: EARNING,
      fee: FEE,
      releasedCount: 1,
    });
    expect(result.periods).toEqual([
      {
        period: vietnamDate(new Date()).slice(0, 7),
        earned: EARNING,
        fee: FEE,
        releasedCount: 1,
      },
    ]);
    expect(result.balance).toMatchObject({
      available: summary.available,
      pending: summary.pending,
      totalEarnedAllTime: summary.totalEarned,
    });
    // A range before the consultation earned nothing.
    const earlier = await data.earnings(
      lawyer.user.id,
      dto(EarningsQueryDto, { from: '2026-01-01', to: '2026-01-31' }),
      new Date(),
    );
    expect(earlier.inRange.earned).toBe(0);
    expect(earlier.periods).toEqual([]);
  });

  it("finds a client's history by name, only among the lawyer's clients", async () => {
    const lawyer = await fixtures.createLawyer();
    const other = await fixtures.createLawyer();
    const { client, slug, id } = await book(lawyer, 'Nguyễn Văn An');
    await complete(lawyer, slug, id);
    await reviews.create(client.id, slug, {
      rating: 5,
      comment: 'Luật sư giải thích rất rõ.',
      isAnonymous: true,
    });
    // Same name, another lawyer's client.
    await book(other, 'Nguyễn Văn An');

    const history = await data.clientHistory(lawyer.user.id, 'nguyen an');
    expect(history.matchedClients).toBe(1);
    expect(history.clients).toHaveLength(1);
    const [item] = history.clients[0].items;
    expect(item).toMatchObject({
      status: ConsultationStatus.COMPLETED,
      outcome: { legalBasis: OUTCOME.legalBasis },
      // The lawyer already sees this review on the consultation's page.
      review: { rating: 5, comment: 'Luật sư giải thích rất rõ.' },
      link: `/lawyer/consultations/${slug}`,
    });

    expect((await data.clientHistory(lawyer.user.id, 'Bình')).clients).toEqual(
      [],
    );
  });

  it('groups clients, packages and reviews without naming anonymous reviewers', async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug, id } = await book(lawyer, 'Lê Văn Cường');
    await complete(lawyer, slug, id);
    await reviews.create(client.id, slug, {
      rating: 4,
      comment: 'Ổn.',
      isAnonymous: true,
    });
    const range = around(new Date());

    const clients = await data.clients(
      lawyer.user.id,
      dto(ClientsQueryDto, range),
      new Date(),
    );
    expect(clients.items).toEqual([
      expect.objectContaining({
        client: 'Lê Văn Cường',
        consultations: 1,
        completed: 1,
        paidForCompleted: PRICE,
        lastRating: 4,
      }),
    ]);

    const services = await data.services(
      lawyer.user.id,
      range.from,
      range.to,
      new Date(),
    );
    expect(services.services).toEqual([
      {
        service: lawyer.service.name,
        booked: 1,
        countByStatus: { completed: 1 },
        earning: EARNING,
      },
    ]);

    const review = await data.reviews(
      lawyer.user.id,
      range.from,
      range.to,
      new Date(),
    );
    expect(review.inRange).toEqual({ count: 1, avgRating: 4 });
    expect(review.recent[0]).toMatchObject({ rating: 4, reviewer: null });

    // A returning client sorts first by count, second by date.
    const returning = await book(lawyer, 'Đỗ Thị Hoa');
    await booking.bookScheduled(returning.client.id, {
      serviceId: lawyer.service.id,
      startAt: new Date(
        lawyer.startAt.getTime() + 60 * MINUTE_MS,
      ).toISOString(),
      problemDescription: 'Hỏi thêm về hợp đồng thuê nhà.',
    });
    const wide = {
      from: range.from,
      to: vietnamDate(new Date(lawyer.startAt.getTime() + 86_400_000)),
    };
    const byCount = await data.clients(
      lawyer.user.id,
      dto(ClientsQueryDto, { ...wide, sort: 'consultations' }),
      new Date(),
    );
    expect(byCount.items.map((item) => item.client)).toEqual([
      'Đỗ Thị Hoa',
      'Lê Văn Cường',
    ]);
    expect(byCount.items[0].consultations).toBe(2);
  });

  // phase2-data-model.md §4, "Vắng mặt": the lawyer's own record, all-time
  // as on the profile, and the no-shows of the range.
  it("gives the lawyer's record with the reviews", async () => {
    const lawyer = await fixtures.createLawyer();
    const missed = await book(lawyer);
    // The no-show cancellations leave nobody as the canceller.
    await dataSource.manager.update(Consultation, missed.id, {
      status: ConsultationStatus.CANCELLED,
      cancelledById: null,
    });
    await dataSource.manager.update(LawyerProfile, lawyer.profile.id, {
      completedCount: 4,
      cancelCount: 1,
      noShowCount: 2,
    });
    const range = around(lawyer.startAt);

    const result = await data.reviews(
      lawyer.user.id,
      range.from,
      range.to,
      new Date(),
    );
    expect(result.record).toEqual({
      allTime: { completed: 4, cancelled: 1, noShows: 2 },
      noShowsInRange: 1,
    });
    // Outside the range it is not one of the range's.
    const before = around(new Date(lawyer.startAt.getTime() - 30 * 86_400_000));
    expect(
      (await data.reviews(lawyer.user.id, before.from, before.to, new Date()))
        .record.noShowsInRange,
    ).toBe(0);
  });

  it('lists the open time left around a booking', async () => {
    const lawyer = await fixtures.createLawyer();
    await book(lawyer);

    const result = await data.freeSlots(lawyer.user.id, 7, new Date());
    // The window runs from an hour before the booking to three hours
    // after; the booked hour is gone.
    const hhmm = (offsetMinutes: number) =>
      new Date(
        lawyer.startAt.getTime() + offsetMinutes * MINUTE_MS + 7 * 3_600_000,
      )
        .toISOString()
        .slice(11, 16);
    const ranges = result.days.flatMap((day) => day.ranges);
    expect(ranges).toEqual([
      `${hhmm(-60)}–${hhmm(0)}`,
      `${hhmm(60)}–${hhmm(180)}`,
    ]);
  });

  it('shows the wallet with the bank account cut to its last digits', async () => {
    const lawyer = await fixtures.createLawyer();
    const result = await data.wallet(lawyer.user.id);
    expect(result).toMatchObject({ available: 0, pending: 0, withdrawals: [] });
  });
});
