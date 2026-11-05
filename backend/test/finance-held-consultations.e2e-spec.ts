import { Role } from 'src/global/globalEnum';
import { PageOptionsDto } from 'src/common/pagination';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { FinanceModule } from 'src/modules/finance/finance.module';
import { FinanceService } from 'src/modules/finance/finance.service';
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

// The admin's view of money ESCROW is still holding. A consultation whose
// time is up and whose outcome never came is the case that needs a person:
// the cron only reminds the lawyer, so nothing moves that money on its own
// (phase2-data-model.md §4 "Kết thúc", §7).
//
//   npm run test:e2e -- finance-held
describe('FinanceService held consultations (database)', () => {
  const fixtures = new ConsultationFixtures('held-test', [FinanceModule]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let finance: FinanceService;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    finance = fixtures.moduleRef.get(FinanceService);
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

  // Accepts it and moves it into the past, so its time is up with no
  // outcome sent — the state this screen exists for.
  async function runOvertime(lawyer: TestLawyer, slug: string, id: number) {
    await lifecycle.accept(lawyer.user.id, slug);
    const startAt = new Date(Date.now() - (DURATION_MINUTES + 5) * MINUTE_MS);
    await dataSource.manager.update(Consultation, id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(id);
  }

  const page = (number: number) =>
    finance.getHeldConsultations(
      Object.assign(new PageOptionsDto(), { page: number, limit: 100 }),
    );

  // The development database holds plenty of consultations besides this
  // suite's, so a row is looked for across the pages rather than assumed
  // to be on the first one.
  async function find(slug: string) {
    for (let number = 1; ; number += 1) {
      const { items, meta } = await page(number);
      const row = items.find((item) => item.slug === slug);
      if (row || number >= meta.totalPages) return row;
    }
  }

  it('lists a fresh booking as held, with nothing overdue about it', async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug } = await book(lawyer);

    const row = await find(slug);
    expect(row).toMatchObject({
      serviceName: lawyer.service.name,
      clientName: client.name,
      lawyerName: lawyer.user.name,
      price: PRICE,
      status: 'requested',
      // Nobody is late: the lawyer still has until respondBy.
      overdueSince: null,
    });
  });

  it('marks a consultation whose time is up without an outcome', async () => {
    const lawyer = await fixtures.createLawyer();
    const { slug, id } = await book(lawyer);
    const before = await finance.getSummary();

    await runOvertime(lawyer, slug, id);

    const row = await find(slug);
    expect(row?.status).toBe('in_progress');
    expect(row?.overdueSince).toEqual(row?.endAt);

    // And it shows up in the numbers at the top of the screen.
    const after = await finance.getSummary();
    expect(after.overdueConsultationCount).toBe(
      before.overdueConsultationCount + 1,
    );
    expect(after.overdueConsultationAmount).toBe(
      before.overdueConsultationAmount + PRICE,
    );
  });

  it('leads with what ended longest ago, so the queue sorts itself', async () => {
    const lawyer = await fixtures.createLawyer();
    const { slug, id } = await book(lawyer);
    await runOvertime(lawyer, slug, id);

    const { items } = await page(1);
    // Earliest ending first is the whole ordering: a consultation whose
    // time is up sorts above everything still to come, so the first page
    // is the admin's queue.
    const endings = items.map((row) => row.endAt.getTime());
    expect(endings).toEqual([...endings].sort((a, b) => a - b));
    expect(items[0].endAt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('drops a consultation once its money has moved on', async () => {
    const lawyer = await fixtures.createLawyer();
    const { slug, id } = await book(lawyer);
    await runOvertime(lawyer, slug, id);
    expect(await find(slug)).toBeDefined();

    const before = await finance.getSummary();
    await lifecycle.submitSummary(lawyer.user.id, slug, OUTCOME);

    // Released: the money is the lawyer's now, so it is no longer held and
    // no longer anybody's problem.
    expect(await find(slug)).toBeUndefined();
    const after = await finance.getSummary();
    expect(after.overdueConsultationCount).toBe(
      before.overdueConsultationCount - 1,
    );
    expect(after.overdueConsultationAmount).toBe(
      before.overdueConsultationAmount - PRICE,
    );
  });
});
