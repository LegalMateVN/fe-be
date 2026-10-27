import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { SettlementStatus } from 'src/modules/consultation/enums/consultation.enums';
import { QueryEarningsDto } from 'src/modules/earnings/dto/earnings.dto';
import { WalletService } from 'src/modules/wallet/wallet.service';
import { EarningsModule } from 'src/modules/earnings/earnings.module';
import { EarningsService } from 'src/modules/earnings/earnings.service';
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
// PRICE at the default 10% fee.
const FEE = PRICE / 10;
const EARNING = PRICE - FEE;

const OUTCOME = {
  summary: 'Đã trao đổi về điều khoản đặt cọc trong hợp đồng thuê nhà.',
  legalBasis: 'Bộ luật Dân sự 2015, Điều 328.',
  recommendations: 'Ký phụ lục ghi rõ mức đặt cọc và điều kiện hoàn cọc.',
};

// The lawyer's earnings page reads money that three other parts wrote: the
// consultation (price, fee, earning, settlement state) and the wallet (what
// is withdrawable and what is still inside the dispute window). What it has
// to get right is the line between them — money held for a consultation
// still under way is the client's, not an earning.
//
//   npm run test:e2e -- earnings
describe('EarningsService (database)', () => {
  const fixtures = new ConsultationFixtures('earnings-test', [EarningsModule]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let earnings: EarningsService;
  let wallets: WalletService;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    earnings = fixtures.moduleRef.get(EarningsService);
    wallets = fixtures.moduleRef.get(WalletService);
  });

  afterAll(() => fixtures.cleanUp());

  const query = (overrides: Partial<QueryEarningsDto> = {}) =>
    Object.assign(new QueryEarningsDto(), overrides);

  // A funded client and a booking two days out.
  async function book(
    lawyer: TestLawyer,
  ): Promise<{ client: User; slug: string; id: number }> {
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

  // Runs the consultation through to the lawyer's outcome, which releases
  // the earning into the pending bucket.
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

  it('starts at nothing for a lawyer who has not been hired', async () => {
    const lawyer = await fixtures.createLawyer();

    expect(await earnings.getSummary(lawyer.user.id)).toEqual({
      available: 0,
      pending: 0,
      nextSettleAt: null,
      totalEarned: 0,
      totalFee: 0,
      completedCount: 0,
      upcomingEarning: 0,
      upcomingCount: 0,
    });
    expect((await earnings.getRows(lawyer.user.id, query())).items).toEqual([]);
  });

  it('counts a booking as upcoming, not as earned', async () => {
    const lawyer = await fixtures.createLawyer();
    await book(lawyer);

    const summary = await earnings.getSummary(lawyer.user.id);
    // The price is in ESCROW and goes back to the client if they cancel,
    // so none of it is the lawyer's yet.
    expect(summary).toMatchObject({
      available: 0,
      pending: 0,
      totalEarned: 0,
      completedCount: 0,
      upcomingEarning: EARNING,
      upcomingCount: 1,
    });
  });

  it('moves an earning from pending to withdrawable when it settles', async () => {
    const lawyer = await fixtures.createLawyer();
    const { slug, id } = await book(lawyer);
    await complete(lawyer, slug, id);

    const released = await earnings.getSummary(lawyer.user.id);
    expect(released).toMatchObject({
      available: 0,
      pending: EARNING,
      totalEarned: EARNING,
      totalFee: FEE,
      completedCount: 1,
      upcomingEarning: 0,
      upcomingCount: 0,
    });
    // The page tells the lawyer when the money arrives.
    const { settleAt } = await dataSource.manager.findOneByOrFail(
      Consultation,
      { id },
    );
    expect(released.nextSettleAt).toEqual(settleAt);

    await dataSource.manager.update(Consultation, id, {
      settleAt: new Date(Date.now() - MINUTE_MS),
    });
    expect(await lifecycle.settle(id)).toBe(true);

    const settled = await earnings.getSummary(lawyer.user.id);
    expect(settled).toMatchObject({
      available: EARNING,
      pending: 0,
      // Settling moves money between buckets; it earns nothing new.
      totalEarned: EARNING,
      completedCount: 1,
      nextSettleAt: null,
    });
  });

  it('lists each consultation with the money it was hired at', async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug, id } = await book(lawyer);
    await complete(lawyer, slug, id);

    const { items } = await earnings.getRows(lawyer.user.id, query());
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      consultationSlug: slug,
      serviceName: lawyer.service.name,
      clientName: client.name,
      price: PRICE,
      platformFee: FEE,
      lawyerEarning: EARNING,
      settlementStatus: SettlementStatus.RELEASED,
    });
    expect(items[0].completedAt).toBeInstanceOf(Date);

    // Filtering by state is what the page's tabs do.
    const held = await earnings.getRows(
      lawyer.user.id,
      query({ settlementStatus: SettlementStatus.HELD }),
    );
    expect(held.items).toEqual([]);
  });

  it("keeps the row after the client's account is gone", async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug, id } = await book(lawyer);
    await complete(lawyer, slug, id);
    await dataSource.manager.softDelete(User, client.id);

    // withDeleted, like the consultation lists: the lawyer still has to be
    // able to account for what they earned (§7).
    const { items } = await earnings.getRows(lawyer.user.id, query());
    expect(items.map((row) => row.consultationSlug)).toEqual([slug]);
    expect(items[0].clientName).toBe(client.name);
  });

  it('counts only what the lawyer kept after a dispute took part of it back', async () => {
    const lawyer = await fixtures.createLawyer();
    const { client, slug, id } = await book(lawyer);
    await complete(lawyer, slug, id);

    // An admin decides a dispute: a third of the price goes back, taken
    // from the lawyer's pending earning and the platform's fee in the
    // proportion they were split at hire time (§6).
    const refund = PRICE / 4;
    const split = await dataSource.transaction((manager) =>
      wallets.refundDisputedConsultation(manager, {
        consultationId: id,
        userId: client.id,
        lawyerUserId: lawyer.user.id,
        amount: refund,
        lawyerEarning: EARNING,
        platformFee: FEE,
      }),
    );
    await dataSource.manager.update(Consultation, id, {
      settlementStatus: SettlementStatus.PARTIALLY_REFUNDED,
    });

    // Added up from the consultation the earning would still read as the
    // full amount; the ledger knows how much of it survived.
    const summary = await earnings.getSummary(lawyer.user.id);
    expect(summary.totalEarned).toBe(EARNING - split.fromLawyer);
    expect(summary.totalFee).toBe(FEE - split.fromPlatform);
    expect(summary.available).toBe(split.settled);
    expect(summary.pending).toBe(0);
    expect(summary.completedCount).toBe(1);

    // And the lawyer can still see the consultation it happened to.
    const { items } = await earnings.getRows(lawyer.user.id, query());
    expect(items.map((row) => row.settlementStatus)).toEqual([
      SettlementStatus.PARTIALLY_REFUNDED,
    ]);
  });

  it('shows one lawyer nothing of another lawyer', async () => {
    const mine = await fixtures.createLawyer();
    const theirs = await fixtures.createLawyer();
    const { slug, id } = await book(theirs);
    await complete(theirs, slug, id);

    expect(await earnings.getSummary(mine.user.id)).toMatchObject({
      totalEarned: 0,
      completedCount: 0,
    });
    expect((await earnings.getRows(mine.user.id, query())).items).toEqual([]);
  });
});
