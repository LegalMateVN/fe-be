import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { PromotionFunding } from 'src/modules/promotion/entities/promotion-funding.entity';
import { UserVoucher } from 'src/modules/promotion/entities/user-voucher.entity';
import { VoucherCampaign } from 'src/modules/promotion/entities/voucher-campaign.entity';
import {
  VoucherCampaignStatus,
  VoucherDiscountType,
} from 'src/modules/promotion/enums/promotion.enums';
import { UserVoucherSource } from 'src/modules/promotion/enums/user-voucher.enums';
import { PromotionFundService } from 'src/modules/promotion/promotion-fund.service';
import { PromotionModule } from 'src/modules/promotion/promotion.module';
import { PromotionReportService } from 'src/modules/promotion/promotion-report.service';
import { vietnamMonth } from 'src/modules/promotion/promotion-report.rules';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { DataSource, In } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  PRICE,
  TestLawyer,
} from './consultation-fixtures';

const DAY_MS = 86_400_000;
const DISCOUNT = 20_000;

// The promotion reports (accountant-voucher.md V4) over consultations made
// through the real booking and lifecycle: what vouchers cost the fund net
// of refunds, by campaign and month; the client–lawyer pair that used
// vouchers twice; and the fee a new lawyer's 7% gave up. The suites run
// one at a time (maxWorkers 1), so the range around this test holds only
// its own consultations.
//
//   npm run test:e2e -- promotion-report
describe('Promotion reports (database)', () => {
  const fixtures = new ConsultationFixtures('promotion-report-test', [
    PromotionModule,
  ]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let fund: PromotionFundService;
  let reports: PromotionReportService;
  let admin: User;
  const campaignIds: number[] = [];

  beforeAll(async () => {
    await fixtures.init();
    ({ dataSource } = fixtures);
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    fund = fixtures.moduleRef.get(PromotionFundService);
    reports = fixtures.moduleRef.get(PromotionReportService);
    admin = await fixtures.createUser(Role.ADMIN);
    await fund.recordManualFunding(admin.id, {
      amount: 1_000_000,
      bankReference: `FT-V4-${Date.now()}`,
    });
  });

  afterAll(async () => {
    await dataSource.manager.delete(VoucherCampaign, { id: In(campaignIds) });
    const fundings = await dataSource.manager.findBy(PromotionFunding, {
      createdById: admin.id,
    });
    await dataSource.manager.delete(WalletTransaction, {
      refType: 'promotion_funding',
      refId: In(fundings.map((funding) => funding.id)),
    });
    await dataSource.manager.delete(PromotionFunding, {
      createdById: admin.id,
    });
    await fixtures.cleanUp();
  });

  async function campaign(name: string): Promise<VoucherCampaign> {
    const now = Date.now();
    const saved = await dataSource.manager.save(VoucherCampaign, {
      name,
      code: `VRP${now.toString(36).toUpperCase()}${campaignIds.length}`,
      discountType: VoucherDiscountType.FIXED,
      discountValue: DISCOUNT,
      quota: 10,
      budget: 200_000,
      startsAt: new Date(now - DAY_MS),
      endsAt: new Date(now + DAY_MS),
      status: VoucherCampaignStatus.ACTIVE,
      createdById: admin.id,
      approvedById: admin.id,
      approvedAt: new Date(),
    });
    campaignIds.push(saved.id);
    return saved;
  }

  async function hire(
    client: User,
    lawyer: TestLawyer,
    of: VoucherCampaign | null,
    startAt = lawyer.startAt,
  ): Promise<string> {
    const voucher = of
      ? await dataSource.manager.save(UserVoucher, {
          campaignId: of.id,
          userId: client.id,
          source: UserVoucherSource.GRANTED,
        })
      : null;
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
      ...(voucher ? { userVoucherId: voucher.id } : {}),
    });
    return slug;
  }

  async function complete(lawyer: TestLawyer, slug: string): Promise<void> {
    await lifecycle.accept(lawyer.user.id, slug);
    const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
      slug,
    });
    const startAt = new Date(Date.now() - 2 * DURATION_MINUTES * MINUTE_MS);
    await dataSource.manager.update(Consultation, id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(id);
    await lifecycle.submitSummary(lawyer.user.id, slug, {
      summary: 'Đã trao đổi.',
      legalBasis: 'Bộ luật Dân sự 2015.',
      recommendations: 'Ký phụ lục hợp đồng.',
    });
  }

  it('adds up voucher costs, the pairs that use them and the fees given up', async () => {
    const from = new Date(Date.now() - 1000);
    const first = await campaign('Giảm 20.000đ (báo cáo V4)');
    const second = await campaign('Giảm 20.000đ lần hai (báo cáo V4)');

    // The same client and lawyer, twice, with two campaigns' vouchers.
    const client = await fixtures.createUser(Role.USER, 1_000_000);
    const lawyer = await fixtures.createLawyer();
    await complete(lawyer, await hire(client, lawyer, first));
    await complete(
      lawyer,
      await hire(
        client,
        lawyer,
        second,
        new Date(lawyer.startAt.getTime() + 2 * DURATION_MINUTES * MINUTE_MS),
      ),
    );

    // Another client's voucher, refunded: costs nothing in the end.
    const other = await fixtures.createUser(Role.USER, 1_000_000);
    const otherLawyer = await fixtures.createLawyer();
    const refunded = await hire(other, otherLawyer, first);
    await lifecycle.reject(otherLawyer.user.id, refunded, 'Bận');

    // A new lawyer at 7% (L1), no voucher: 30.000đ − 21.000đ given up.
    const newLawyer = await fixtures.createLawyer({
      newLawyerFeePercent: 7,
      newLawyerFeeEndsAt: new Date(Date.now() + DAY_MS),
    });
    await complete(newLawyer, await hire(other, newLawyer, null));

    const to = new Date(Date.now() + 1000);
    const report = await reports.report(from, to);

    expect(report.vouchers.total).toEqual({
      subsidized: 3 * DISCOUNT,
      returned: DISCOUNT,
      cost: 2 * DISCOUNT,
      consultations: 2,
    });
    expect(report.vouchers.byMonth.map((m) => m.month)).toEqual([
      vietnamMonth(new Date()),
    ]);
    const byCampaign = report.vouchers.byCampaign
      .map((c) => [
        c.campaignId,
        c.name,
        c.subsidized,
        c.returned,
        c.cost,
        c.consultations,
      ])
      .sort((a, b) => Number(a[0]) - Number(b[0]));
    expect(byCampaign).toEqual([
      [first.id, first.name, 2 * DISCOUNT, DISCOUNT, DISCOUNT, 1],
      [second.id, second.name, DISCOUNT, 0, DISCOUNT, 1],
    ]);

    expect(report.vouchers.pairs).toEqual([
      expect.objectContaining({
        clientId: client.id,
        clientEmail: client.email,
        lawyerProfileId: lawyer.profile.id,
        lawyerName: lawyer.user.name,
        consultations: 2,
        discount: 2 * DISCOUNT,
        campaigns: [first.code, second.code],
      }),
    ]);

    expect(report.feesWaived.total).toEqual({
      waived: PRICE / 10 - (PRICE * 7) / 100,
      consultations: 1,
      lawyers: 1,
    });
    expect(report.feesWaived.byProgramme).toEqual([
      expect.objectContaining({ feePromotionId: null, name: null }),
    ]);

    // Nothing outside the range.
    const before = await reports.report(
      new Date(from.getTime() - DAY_MS),
      from,
    );
    expect(
      before.vouchers.byCampaign.filter((c) =>
        campaignIds.includes(c.campaignId ?? -1),
      ),
    ).toEqual([]);
  });

  it('refuses a range that ends before it starts, or is too long', async () => {
    const now = new Date();
    await expect(reports.report(now, now)).rejects.toThrow();
    await expect(
      reports.report(new Date(now.getTime() - 800 * DAY_MS), now),
    ).rejects.toThrow();
  });
});
