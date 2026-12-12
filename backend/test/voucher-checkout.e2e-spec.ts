import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { ConsultationMode } from 'src/modules/consultation/enums/consultation.enums';
import { FinanceModule } from 'src/modules/finance/finance.module';
import { FinanceService } from 'src/modules/finance/finance.service';
import { Invoice } from 'src/modules/invoice/entities/invoice.entity';
import { InvoiceStatus } from 'src/modules/invoice/enums/invoice.enums';
import {
  splitDiscountedVat,
  splitVat,
} from 'src/modules/invoice/invoice-format';
import { PromotionFunding } from 'src/modules/promotion/entities/promotion-funding.entity';
import { UserVoucher } from 'src/modules/promotion/entities/user-voucher.entity';
import { VoucherCampaign } from 'src/modules/promotion/entities/voucher-campaign.entity';
import {
  VoucherAppliesTo,
  VoucherCampaignStatus,
  VoucherDiscountType,
} from 'src/modules/promotion/enums/promotion.enums';
import {
  UserVoucherSource,
  UserVoucherStatus,
} from 'src/modules/promotion/enums/user-voucher.enums';
import { PromotionFundService } from 'src/modules/promotion/promotion-fund.service';
import { PromotionModule } from 'src/modules/promotion/promotion.module';
import {
  ReportCategory,
  ReportStatus,
} from 'src/modules/report/enums/report.enums';
import { ReportService } from 'src/modules/report/report.service';
import { User } from 'src/modules/user/entities/user.entity';
import { WalletTransaction } from 'src/modules/wallet/entities/wallet-transaction.entity';
import { SystemWalletCode } from 'src/modules/wallet/enums/wallet.enums';
import { DataSource, In } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  PRICE,
  TestLawyer,
} from './consultation-fixtures';

const DAY_MS = 86_400_000;
const BALANCE = 1_000_000;
// PRICE (300.000đ) at the default 10% fee.
const FEE = PRICE / 10;
// The voucher of most tests: 20.000đ off, under the fee, so the client
// pays 280.000đ and the PROMOTION fund 20.000đ.
const DISCOUNT = 20_000;
const PAID = PRICE - DISCOUNT;

// Hiring with a voucher (accountant-voucher.md § B4 steps 4–5, B5, V3)
// against the real database, through the real booking, lifecycle and
// dispute: what the voucher takes off, who pays what into ESCROW, the
// voucher and the campaign's budget coming back on a refund, a dispute
// refunding at most what the client paid, and the invoice's discount line.
// §6's invariant is measured as a drift that must not move, as in
// money-loop.e2e-spec.ts.
//
//   npm run test:e2e -- voucher-checkout
describe('Hiring with a voucher (database)', () => {
  const fixtures = new ConsultationFixtures('voucher-checkout-test', [
    PromotionModule,
    FinanceModule,
  ]);
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let consultations: ConsultationService;
  let reports: ReportService;
  let fund: PromotionFundService;
  let finance: FinanceService;
  let admin: User;
  const campaignIds: number[] = [];

  beforeAll(async () => {
    await fixtures.init();
    ({ dataSource } = fixtures);
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    consultations = fixtures.moduleRef.get(ConsultationService);
    reports = fixtures.moduleRef.get(ReportService);
    fund = fixtures.moduleRef.get(PromotionFundService);
    finance = fixtures.moduleRef.get(FinanceService);
    admin = await fixtures.createUser(Role.ADMIN);
    // Real money in the fund, the way the accountant records a transfer:
    // counted by §6 as money that came into the platform.
    await fund.recordManualFunding(admin.id, {
      amount: 1_000_000,
      bankReference: `FT-V3-${Date.now()}`,
    });
  });

  // Campaigns and the funding row point at the admin (RESTRICT), so they
  // go before the fixtures delete the users. A deleted voucher only
  // unlinks its consultation (SET NULL); the fixtures still refund what is
  // held from the consultation's own discountAmount. The fund's ledger
  // rows go with the system-wallet snapshot.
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

  async function drift(): Promise<number> {
    const summary = await finance.getSummary();
    return summary.walletsTotal - summary.expectedTotal;
  }

  async function campaign(
    overrides: Partial<VoucherCampaign> = {},
  ): Promise<VoucherCampaign> {
    const now = Date.now();
    const saved = await dataSource.manager.save(VoucherCampaign, {
      name: 'Giảm 20.000đ (kiểm thử V3)',
      code: `VCT${now.toString(36).toUpperCase()}${campaignIds.length}`,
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
      ...overrides,
    });
    campaignIds.push(saved.id);
    return saved;
  }

  async function voucherFor(
    userId: number,
    of: VoucherCampaign,
  ): Promise<UserVoucher> {
    return dataSource.manager.save(UserVoucher, {
      campaignId: of.id,
      userId,
      source: UserVoucherSource.GRANTED,
    });
  }

  interface Hire {
    lawyer: TestLawyer;
    client: User;
    voucher: UserVoucher;
    campaign: VoucherCampaign;
  }

  async function ready(
    overrides: Partial<VoucherCampaign> = {},
  ): Promise<Hire> {
    const lawyer = await fixtures.createLawyer();
    const client = await fixtures.createUser(Role.USER, BALANCE);
    const of = await campaign(overrides);
    return {
      lawyer,
      client,
      campaign: of,
      voucher: await voucherFor(client.id, of),
    };
  }

  const book = (hire: Hire, userVoucherId = hire.voucher.id) =>
    booking.bookScheduled(hire.client.id, {
      serviceId: hire.lawyer.service.id,
      startAt: hire.lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
      userVoucherId,
    });

  const reloadVoucher = (id: number) =>
    dataSource.manager.findOneByOrFail(UserVoucher, { id });
  const reloadCampaign = (id: number) =>
    dataSource.manager.findOneByOrFail(VoucherCampaign, { id });
  const reloadConsultation = (slug: string) =>
    dataSource.manager.findOneByOrFail(Consultation, { slug });

  async function complete(hire: Hire, slug: string): Promise<number> {
    await lifecycle.accept(hire.lawyer.user.id, slug);
    const { id } = await reloadConsultation(slug);
    const startAt = new Date(Date.now() - 2 * DURATION_MINUTES * MINUTE_MS);
    await dataSource.manager.update(Consultation, id, {
      startAt,
      endAt: new Date(startAt.getTime() + DURATION_MINUTES * MINUTE_MS),
    });
    await lifecycle.start(id);
    await lifecycle.submitSummary(hire.lawyer.user.id, slug, {
      summary: 'Đã trao đổi.',
      legalBasis: 'Bộ luật Dân sự 2015.',
      recommendations: 'Ký phụ lục hợp đồng.',
    });
    return id;
  }

  describe('the booking step', () => {
    it('lists the vouchers with what each takes off, the best usable first', async () => {
      const hire = await ready();
      const bigger = await campaign({ discountValue: 25_000 });
      const later = await campaign({
        startsAt: new Date(Date.now() + DAY_MS),
        endsAt: new Date(Date.now() + 2 * DAY_MS),
      });
      const instantOnly = await campaign({
        appliesTo: VoucherAppliesTo.INSTANT,
      });
      // Above the 10% fee: capped at it.
      const huge = await campaign({ discountValue: 100_000 });
      for (const of of [bigger, later, instantOnly, huge]) {
        await voucherFor(hire.client.id, of);
      }

      const options = await booking.voucherOptions(hire.client.id, {
        serviceId: hire.lawyer.service.id,
        mode: ConsultationMode.SCHEDULED,
      });

      expect(options.price).toBe(PRICE);
      expect(
        options.items.map((item) => [
          item.campaignId,
          item.discountAmount,
          item.unusableReason,
        ]),
      ).toEqual([
        [huge.id, FEE, null],
        [bigger.id, 25_000, null],
        [hire.campaign.id, DISCOUNT, null],
        // Unusable ones last, still listed so the client sees them; the
        // one running out first on top.
        [instantOnly.id, 0, 'mode'],
        [later.id, 0, 'notStarted'],
      ]);
    });
  });

  describe('hiring', () => {
    it('takes the voucher off what the client pays; the fund pays the rest into ESCROW', async () => {
      const hire = await ready();
      // After the setup, which credits the client's wallet directly.
      const driftBefore = await drift();
      const escrow = await fixtures.systemBalance(SystemWalletCode.ESCROW);
      const promotion = await fixtures.systemBalance(
        SystemWalletCode.PROMOTION,
      );

      const booked = await book(hire);

      expect(booked).toMatchObject({
        price: PRICE,
        discountAmount: DISCOUNT,
        paidAmount: PAID,
      });
      expect(await fixtures.balanceOf(hire.client.id)).toBe(BALANCE - PAID);
      expect(await fixtures.systemBalance(SystemWalletCode.ESCROW)).toBe(
        escrow + PRICE,
      );
      expect(await fixtures.systemBalance(SystemWalletCode.PROMOTION)).toBe(
        promotion - DISCOUNT,
      );
      const row = await reloadConsultation(booked.slug);
      expect(row).toMatchObject({
        userVoucherId: hire.voucher.id,
        discountAmount: DISCOUNT,
        // The lawyer's side is on the full price, as without a voucher.
        platformFee: FEE,
        lawyerEarning: PRICE - FEE,
      });
      expect(await reloadVoucher(hire.voucher.id)).toMatchObject({
        status: UserVoucherStatus.USED,
        consultationId: row.id,
      });
      expect(await reloadCampaign(hire.campaign.id)).toMatchObject({
        usedCount: 1,
        spentAmount: DISCOUNT,
      });
      // The client's page names the voucher.
      const detail = await consultations.findOneForClient(
        hire.client.id,
        booked.slug,
      );
      expect(detail.voucher).toEqual({
        name: hire.campaign.name,
        code: hire.campaign.code,
      });
      expect(await drift()).toBe(driftBefore);
    });

    it("caps the discount at a new lawyer's lower fee", async () => {
      const hire = await ready({ discountValue: 100_000 });
      // 7% for the first days (L1).
      await dataSource.manager.update(
        'LawyerProfiles',
        { id: hire.lawyer.profile.id },
        {
          newLawyerFeePercent: 7,
          newLawyerFeeEndsAt: new Date(Date.now() + DAY_MS),
        },
      );

      const booked = await book(hire);

      expect(booked.discountAmount).toBe((PRICE * 7) / 100);
      expect(await fixtures.balanceOf(hire.client.id)).toBe(
        BALANCE - PRICE + (PRICE * 7) / 100,
      );
    });

    it('refuses a voucher that is not the client’s, used, or not for this hire, and leaves nothing behind', async () => {
      const hire = await ready();
      const stranger = await fixtures.createUser(Role.USER, BALANCE);
      await expect(
        booking.bookScheduled(stranger.id, {
          serviceId: hire.lawyer.service.id,
          startAt: hire.lawyer.startAt.toISOString(),
          problemDescription: 'Tôi cần tư vấn.',
          userVoucherId: hire.voucher.id,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);

      const instantOnly = await campaign({
        appliesTo: VoucherAppliesTo.INSTANT,
      });
      const wrongKind = await voucherFor(hire.client.id, instantOnly);
      await expect(book(hire, wrongKind.id)).rejects.toThrow(
        'Voucher này chỉ dùng cho tư vấn ngay',
      );

      const firstOnly = await campaign({ firstBookingOnly: true });
      const welcome = await voucherFor(hire.client.id, firstOnly);
      await book(hire);
      // Now the client has hired: the welcome voucher is out of reach,
      // and the one just spent can't be spent twice.
      const other = await fixtures.createLawyer();
      const again = (userVoucherId: number) =>
        booking.bookScheduled(hire.client.id, {
          serviceId: other.service.id,
          startAt: other.startAt.toISOString(),
          problemDescription: 'Tôi cần tư vấn thêm.',
          userVoucherId,
        });
      await expect(again(welcome.id)).rejects.toThrow(
        'Voucher này chỉ dành cho khách chưa từng thuê luật sư',
      );
      await expect(again(hire.voucher.id)).rejects.toThrow(
        'Voucher này đã được dùng',
      );
      // Only the one good booking holds money.
      expect(await fixtures.balanceOf(hire.client.id)).toBe(BALANCE - PAID);
      expect(
        await dataSource.manager.countBy(Consultation, {
          userId: hire.client.id,
        }),
      ).toBe(1);
      expect(await reloadVoucher(welcome.id)).toMatchObject({
        status: UserVoucherStatus.AVAILABLE,
      });
    });

    it('rolls the whole hire back when the campaign is used up', async () => {
      const hire = await ready({ budget: DISCOUNT - 1 + DISCOUNT });
      await dataSource.manager.update(VoucherCampaign, hire.campaign.id, {
        spentAmount: DISCOUNT,
        usedCount: 1,
      });

      await expect(book(hire)).rejects.toBeInstanceOf(BadRequestException);

      expect(await fixtures.balanceOf(hire.client.id)).toBe(BALANCE);
      expect(await reloadVoucher(hire.voucher.id)).toMatchObject({
        status: UserVoucherStatus.AVAILABLE,
        consultationId: null,
      });
      expect(await reloadCampaign(hire.campaign.id)).toMatchObject({
        usedCount: 1,
        spentAmount: DISCOUNT,
      });
    });

    it('spends one voucher once when two hires race for it', async () => {
      const hire = await ready();
      const second = await fixtures.createLawyer();
      const results = await Promise.allSettled([
        book(hire),
        booking.bookScheduled(hire.client.id, {
          serviceId: second.service.id,
          startAt: new Date(
            second.startAt.getTime() + 2 * DURATION_MINUTES * MINUTE_MS,
          ).toISOString(),
          problemDescription: 'Tôi cần tư vấn.',
          userVoucherId: hire.voucher.id,
        }),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(await reloadCampaign(hire.campaign.id)).toMatchObject({
        usedCount: 1,
        spentAmount: DISCOUNT,
      });
    });
  });

  describe('a refund', () => {
    it('gives the client what they paid, the fund its part and the voucher back', async () => {
      const hire = await ready();
      // After the setup, which credits the client's wallet directly.
      const driftBefore = await drift();
      const promotion = await fixtures.systemBalance(
        SystemWalletCode.PROMOTION,
      );
      const { slug } = await book(hire);

      await lifecycle.cancel('client', hire.client.id, slug, null);

      expect(await fixtures.balanceOf(hire.client.id)).toBe(BALANCE);
      expect(await fixtures.systemBalance(SystemWalletCode.PROMOTION)).toBe(
        promotion,
      );
      expect(await reloadVoucher(hire.voucher.id)).toMatchObject({
        status: UserVoucherStatus.AVAILABLE,
        consultationId: null,
        usedAt: null,
      });
      expect(await reloadCampaign(hire.campaign.id)).toMatchObject({
        usedCount: 0,
        spentAmount: 0,
      });
      // The cancelled consultation still shows what it was hired with.
      expect(await reloadConsultation(slug)).toMatchObject({
        userVoucherId: hire.voucher.id,
        discountAmount: DISCOUNT,
      });
      expect(await drift()).toBe(driftBefore);

      // And it can be spent again.
      await book(hire);
      expect(await reloadVoucher(hire.voucher.id)).toMatchObject({
        status: UserVoucherStatus.USED,
      });
    });

    it('lets the voucher expire when its campaign is over by then', async () => {
      const hire = await ready();
      const { slug } = await book(hire);
      await dataSource.manager.update(VoucherCampaign, hire.campaign.id, {
        status: VoucherCampaignStatus.ENDED,
        endedAt: new Date(),
      });

      await lifecycle.reject(hire.lawyer.user.id, slug, 'Tôi bận.');

      expect(await fixtures.balanceOf(hire.client.id)).toBe(BALANCE);
      expect(await reloadVoucher(hire.voucher.id)).toMatchObject({
        status: UserVoucherStatus.EXPIRED,
      });
      // The money is back in the fund all the same.
      expect(await reloadCampaign(hire.campaign.id)).toMatchObject({
        usedCount: 0,
        spentAmount: 0,
      });
    });
  });

  describe('completion and disputes', () => {
    it('releases the full price and invoices what the client paid, with a discount line', async () => {
      const hire = await ready();
      const { slug } = await book(hire);
      const id = await complete(hire, slug);

      expect(await fixtures.balancesOf(hire.lawyer.user.id)).toEqual({
        balance: 0,
        pendingBalance: PRICE - FEE,
      });
      const invoice = await dataSource.manager.findOneByOrFail(Invoice, {
        consultationId: id,
      });
      expect(invoice).toMatchObject({
        totalAmount: PAID,
        // 280.000đ with VAT 10%; 300.000đ is 272.727đ before VAT.
        amountBeforeTax: 254_545,
        vatAmount: 25_455,
        discountAmount: 272_727 - 254_545,
        discountLabel: `Voucher ${hire.campaign.code}`,
      });
    });

    it('refunds a dispute out of what the client paid; the fund gets its share, the voucher stays used', async () => {
      const hire = await ready();
      // After the setup, which credits the client's wallet directly.
      const driftBefore = await drift();
      const { slug } = await book(hire);
      const id = await complete(hire, slug);
      const promotion = await fixtures.systemBalance(
        SystemWalletCode.PROMOTION,
      );
      const { id: reportId } = await reports.create(hire.client.id, slug, {
        category: ReportCategory.DISPUTE_REFUND,
        description: 'Luật sư trả lời qua loa, không đúng vấn đề tôi hỏi.',
      });

      // Never more than the client paid.
      await expect(
        reports.resolve(reportId, admin.id, {
          outcome: ReportStatus.RESOLVED,
          adminNote: 'Quá số đã trả.',
          refundAmount: PAID + 1,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      // Half of what they paid: r = 1/2.
      await reports.resolve(reportId, admin.id, {
        outcome: ReportStatus.RESOLVED,
        adminNote: 'Hoàn một nửa.',
        refundAmount: PAID / 2,
      });

      expect(await fixtures.balanceOf(hire.client.id)).toBe(BALANCE - PAID / 2);
      expect(await fixtures.systemBalance(SystemWalletCode.PROMOTION)).toBe(
        promotion + DISCOUNT / 2,
      );
      // The lawyer gives back half and keeps half, settled at once.
      expect(await fixtures.balancesOf(hire.lawyer.user.id)).toEqual({
        balance: (PRICE - FEE) / 2,
        pendingBalance: 0,
      });
      expect(await reloadVoucher(hire.voucher.id)).toMatchObject({
        status: UserVoucherStatus.USED,
      });
      // Replaced by an invoice for what the client paid in the end, with
      // the discount left after the fund took its half back.
      const invoices = await dataSource.manager.find(Invoice, {
        where: { consultationId: id },
        order: { id: 'ASC' },
      });
      expect(invoices.map((invoice) => invoice.status)).toEqual([
        InvoiceStatus.REPLACED,
        InvoiceStatus.ISSUED,
      ]);
      expect(invoices[1]).toMatchObject({
        totalAmount: PAID / 2,
        discountLabel: `Voucher ${hire.campaign.code}`,
      });
      // Service line (before VAT) = what the client and the fund paid
      // together after the refund: PRICE / 2.
      const vat = Number(invoices[1].vatPercent);
      const kept = splitDiscountedVat(PAID / 2, DISCOUNT / 2, vat);
      expect(invoices[1]).toMatchObject(kept);
      expect(invoices[1].amountBeforeTax + invoices[1].discountAmount).toBe(
        splitVat(PRICE / 2, vat).amountBeforeTax,
      );
      expect(await drift()).toBe(driftBefore);
    });
  });
});
