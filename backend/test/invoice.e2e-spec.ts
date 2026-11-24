import { ConflictException, NotFoundException } from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { Invoice } from 'src/modules/invoice/entities/invoice.entity';
import { QueryAdminInvoicesDto } from 'src/modules/invoice/dto/query-admin-invoices.dto';
import { InvoiceStatus } from 'src/modules/invoice/enums/invoice.enums';
import { invoiceSeries } from 'src/modules/invoice/invoice-format';
import { InvoiceService } from 'src/modules/invoice/invoice.service';
import {
  ReportCategory,
  ReportStatus,
} from 'src/modules/report/enums/report.enums';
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

const BALANCE = 1_000_000;

// InvoiceService against the real database (see ConsultationFixtures): the
// invoice comes from the real completion and dispute flows. The PDF isn't
// rendered here — pdfmake needs fontkit, an ES module Jest can't load
// (invoice-pdf.spec.ts checks the layout instead).
//
//   npm run test:e2e -- invoice
describe('InvoiceService (database)', () => {
  const fixtures = new ConsultationFixtures('invoice-test');
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let reports: ReportService;
  let consultations: ConsultationService;
  let invoices: InvoiceService;
  let admin: User;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    reports = fixtures.moduleRef.get(ReportService);
    consultations = fixtures.moduleRef.get(ConsultationService);
    invoices = fixtures.moduleRef.get(InvoiceService);
    admin = await fixtures.createUser(Role.ADMIN);
  });

  afterAll(() => fixtures.cleanUp());

  interface Completed {
    lawyer: TestLawyer;
    client: User;
    slug: string;
    id: number;
  }

  async function completed(): Promise<Completed> {
    const lawyer = await fixtures.createLawyer();
    const client = await fixtures.createUser(Role.USER, BALANCE);
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: lawyer.service.id,
      startAt: lawyer.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng lao động.',
    });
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
      legalBasis: 'Bộ luật Lao động 2019.',
      recommendations: 'Gửi đơn tới hoà giải viên.',
    });
    return { lawyer, client, slug, id };
  }

  const invoicesOf = (consultationId: number) =>
    dataSource.manager.find(Invoice, {
      where: { consultationId },
      order: { id: 'ASC' },
    });

  async function disputeAndRefund(booked: Completed, refundAmount: number) {
    const { id: reportId } = await reports.create(
      booked.client.id,
      booked.slug,
      {
        category: ReportCategory.DISPUTE_REFUND,
        description: 'Luật sư trả lời qua loa, không đúng vấn đề tôi hỏi.',
      },
    );
    await reports.resolve(reportId, admin.id, {
      outcome: ReportStatus.RESOLVED,
      adminNote: 'Hoàn tiền cho khách.',
      refundAmount,
    });
  }

  it('invoices the client the full price, VAT included, on completion', async () => {
    const booked = await completed();
    const [invoice] = await invoicesOf(booked.id);
    expect(invoice).toMatchObject({
      series: invoiceSeries(invoice.issuedAt, 'LM'),
      userId: booked.client.id,
      buyerName: booked.client.name,
      buyerEmail: booked.client.email,
      totalAmount: PRICE,
      vatPercent: 10,
      amountBeforeTax: 272_727,
      vatAmount: 27_273,
      status: InvoiceStatus.ISSUED,
      replacesInvoiceId: null,
      emailedAt: null,
    });
    expect(invoice.itemName).toContain(booked.lawyer.service.name);
    expect(invoice.itemName).toContain(booked.lawyer.user.name);
    expect(invoice.lookupCode).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);

    // Issuing again changes nothing.
    await dataSource.transaction((manager) =>
      invoices.issueForConsultation(manager, booked.id),
    );
    expect(await invoicesOf(booked.id)).toHaveLength(1);
  });

  it('numbers invoices one after another', async () => {
    const [first] = await invoicesOf((await completed()).id);
    const [second] = await invoicesOf((await completed()).id);
    expect(second.series).toBe(first.series);
    expect(second.number).toBe(first.number + 1);
  });

  it('shows the invoice on the client’s consultation page, and looks it up by code', async () => {
    const booked = await completed();
    const detail = await consultations.findOneForClient(
      booked.client.id,
      booked.slug,
    );
    expect(detail.invoices).toHaveLength(1);
    const [invoice] = detail.invoices;
    expect(invoice).toMatchObject({
      status: InvoiceStatus.ISSUED,
      totalAmount: PRICE,
    });
    expect(invoice.number).toMatch(/^\d{8}$/);

    const found = await invoices.lookUp(invoice.lookupCode.toLowerCase());
    expect(found).toMatchObject({
      number: invoice.number,
      buyerName: booked.client.name,
    });
    await expect(invoices.lookUp('NOSUCHCODE')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('cancels the invoice when the whole price is refunded', async () => {
    const booked = await completed();
    await disputeAndRefund(booked, PRICE);
    const rows = await invoicesOf(booked.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe(InvoiceStatus.CANCELLED);
    expect(rows[0].cancelledAt).not.toBeNull();
  });

  it('replaces the invoice with one for what was paid after a partial refund', async () => {
    const booked = await completed();
    await disputeAndRefund(booked, 100_000);
    const [original, replacement] = await invoicesOf(booked.id);
    expect(original.status).toBe(InvoiceStatus.REPLACED);
    expect(original.cancelReason).toContain('100.000');
    expect(replacement).toMatchObject({
      status: InvoiceStatus.ISSUED,
      replacesInvoiceId: original.id,
      totalAmount: PRICE - 100_000,
      amountBeforeTax: 181_818,
      vatAmount: 18_182,
    });
    expect(replacement.number).toBeGreaterThan(original.number);
    const detail = await consultations.findOneForClient(
      booked.client.id,
      booked.slug,
    );
    expect(detail.invoices.map((invoice) => invoice.status)).toEqual([
      InvoiceStatus.ISSUED,
      InvoiceStatus.REPLACED,
    ]);

    // The admin finds both by the buyer, and only the live one counts.
    const query = Object.assign(new QueryAdminInvoicesDto(), {
      search: booked.client.email,
    });
    const { items } = await invoices.findAllForAdmin(query);
    expect(items.map((invoice) => invoice.status)).toEqual([
      InvoiceStatus.ISSUED,
      InvoiceStatus.REPLACED,
    ]);
    expect(items[0]).toMatchObject({
      consultationSlug: booked.slug,
      buyerEmail: booked.client.email,
    });
    expect(await invoices.summaryForAdmin(query)).toEqual({
      count: 2,
      issuedCount: 1,
      amountBeforeTax: 181_818,
      vatAmount: 18_182,
      totalAmount: PRICE - 100_000,
    });
    // By its number too, and by status.
    const byNumber = await invoices.findAllForAdmin(
      Object.assign(new QueryAdminInvoicesDto(), {
        search: items[0].number,
        status: InvoiceStatus.ISSUED,
      }),
    );
    expect(byNumber.items.map((invoice) => invoice.id)).toEqual([items[0].id]);
    // A replaced invoice isn't sent again.
    await expect(invoices.resendEmail(items[1].id)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
