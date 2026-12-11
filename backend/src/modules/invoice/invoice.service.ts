import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Paginated, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { EntityManager, IsNull, MoreThan, Repository } from 'typeorm';
import {
  Consultation,
  paidAmountOf,
} from '../consultation/entities/consultation.entity';
import { MailService } from '../mail/mail.service';
import { Invoice } from './entities/invoice.entity';
import { InvoiceStatus } from './enums/invoice.enums';
import {
  DEFAULT_SERIES_SUFFIX,
  formatInvoiceDate,
  formatInvoiceNumber,
  formatVnd,
  invoiceSeries,
  isValidSeriesSuffix,
  newLookupCode,
  normalizeLookupCode,
  splitDiscountedVat,
} from './invoice-format';
import { renderInvoicePdf } from './invoice-pdf';
import { QueryAdminInvoicesDto } from './dto/query-admin-invoices.dto';
import {
  AdminInvoice,
  AdminInvoiceSummary,
  ConsultationInvoice,
  PublicInvoiceResponse,
  toAdminInvoice,
  toConsultationInvoice,
  toPublicInvoiceResponse,
} from './invoice.mapper';

const DEFAULT_SELLER_NAME = 'LegalMateVN';
const DEFAULT_VAT_PERCENT = 10;
const DEFAULT_SELLER_EMAIL = 'support@legalmate.vn';
// The mail job gives up on an invoice this old: a mail server down that
// long needs someone to look, and the invoice is on the consultation's page
// anyway.
const MAIL_RETRY_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
const MAIL_BATCH = 20;

export interface InvoicePdf {
  buffer: Buffer;
  fileName: string;
}

// The VAT invoices the platform issues (phase2-data-model.md §3.4).
//
// The platform sells the consultation: the client pays it the full price
// and the lawyer's share is its cost, so the client gets one invoice for the
// price, VAT included, when the consultation completes — the moment the
// service has been provided (Nghị định 123/2020, Điều 9, khoản 2). Top-ups
// get none: money put in the wallet pays for nothing yet.
//
// A dispute refund after that changes what the client paid: refunded in
// full, the invoice is cancelled; in part, it is replaced by one for what
// the client finally paid.
//
// Issuing happens inside the caller's transaction, so a completed
// consultation always has its invoice and a rolled-back one never does.
// The PDF is rendered from the stored row on each request and emailed by a
// job once the transaction has committed.
@Injectable()
export class InvoiceService {
  private readonly logger = new Logger(InvoiceService.name);
  private isMailing = false;

  constructor(
    @InjectRepository(Invoice)
    private readonly invoiceRepository: Repository<Invoice>,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  // Does nothing when the consultation already has a live invoice.
  async issueForConsultation(
    manager: EntityManager,
    consultationId: number,
  ): Promise<Invoice | null> {
    const live = await manager.findOneBy(Invoice, {
      consultationId,
      status: InvoiceStatus.ISSUED,
    });
    if (live) return null;
    const consultation = await manager.findOneOrFail(Consultation, {
      where: { id: consultationId },
      relations: INVOICE_RELATIONS,
    });
    // What the client paid: a voucher's discount is on the invoice as its
    // own line (accountant-voucher.md § B5).
    return this.issue(
      manager,
      consultation,
      paidAmountOf(consultation),
      consultation.discountAmount,
      null,
    );
  }

  // After WalletService.refundDisputedConsultation, in its transaction.
  // `discountBack` is the part of the voucher's discount that went back to
  // the promotion fund (its `toPromotion`): what the client and the fund
  // paid together shrank, so the replacement shows only the discount left.
  async applyDisputeRefund(
    manager: EntityManager,
    consultationId: number,
    refundAmount: number,
    discountBack = 0,
  ): Promise<void> {
    const live = await manager
      .createQueryBuilder(Invoice, 'invoice')
      .setLock('pessimistic_write')
      .where('invoice.consultationId = :consultationId', { consultationId })
      .andWhere('invoice.status = :issued', { issued: InvoiceStatus.ISSUED })
      .getOne();
    // Completed before invoices existed.
    if (!live || refundAmount <= 0) return;

    const paid = live.totalAmount - refundAmount;
    const now = new Date();
    if (paid <= 0) {
      await manager.update(Invoice, live.id, {
        status: InvoiceStatus.CANCELLED,
        cancelledAt: now,
        cancelReason: 'Hoàn tiền toàn bộ theo kết quả giải quyết khiếu nại',
      });
      this.logger.log(`Invoice id=${live.id} cancelled (full refund)`);
      return;
    }

    await manager.update(Invoice, live.id, {
      status: InvoiceStatus.REPLACED,
      cancelledAt: now,
      cancelReason: `Hoàn tiền ${formatVnd(refundAmount)} đồng theo kết quả giải quyết khiếu nại`,
    });
    const consultation = await manager.findOneOrFail(Consultation, {
      where: { id: consultationId },
      relations: INVOICE_RELATIONS,
    });
    const replacement = await this.issue(
      manager,
      consultation,
      paid,
      Math.max(0, consultation.discountAmount - discountBack),
      live,
    );
    this.logger.log(
      `Invoice id=${live.id} replaced by id=${replacement.id} (refund ${refundAmount})`,
    );
  }

  // For the client's consultation page, where they find its invoices — as a
  // shopping site shows an order's invoice in the order's details.
  async findForConsultation(
    consultationId: number,
  ): Promise<ConsultationInvoice[]> {
    const invoices = await this.invoiceRepository.find({
      where: { consultationId },
      order: { issuedAt: 'DESC', id: 'DESC' },
    });
    return invoices.map(toConsultationInvoice);
  }

  // The public lookup: the code is all it takes, as on any e-invoice
  // provider's lookup page.
  async lookUp(code: string): Promise<PublicInvoiceResponse> {
    return toPublicInvoiceResponse(await this.findByCodeOrThrow(code));
  }

  async renderPdf(code: string): Promise<InvoicePdf> {
    const invoice = await this.findByCodeOrThrow(code);
    const replaced = invoice.replacesInvoiceId
      ? await this.invoiceRepository.findOneBy({
          id: invoice.replacesInvoiceId,
        })
      : null;
    const buffer = await renderInvoicePdf({
      ...invoice,
      replaces: replaced
        ? {
            series: replaced.series,
            number: replaced.number,
            issuedAt: replaced.issuedAt,
          }
        : null,
      lookupUrl: this.lookupUrl(invoice.lookupCode),
    });
    return { buffer, fileName: pdfFileName(invoice) };
  }

  // ── The admin ──────────────────────────────────────────────────────────

  // Every invoice, newest first (like a typical admin invoice list). Read
  // only: an invoice changes with the money, so it is cancelled or replaced
  // by deciding the dispute (/admin/reports), never by hand.
  async findAllForAdmin(
    query: QueryAdminInvoicesDto,
  ): Promise<Paginated<AdminInvoice>> {
    const qb = this.adminQuery(query)
      .leftJoinAndMapOne(
        'invoice.consultation',
        Consultation,
        'consultation',
        'consultation.id = invoice.consultationId',
      )
      .orderBy('invoice.issuedAt', 'DESC')
      .addOrderBy('invoice.id', 'DESC');
    const { items, meta } = await paginate(qb, query);
    return {
      items: items.map((invoice) =>
        toAdminInvoice(
          invoice,
          (invoice as Invoice & { consultation: Consultation }).consultation
            .slug,
        ),
      ),
      meta,
    };
  }

  // What the filtered invoices add up to. Only issued ones count: a
  // cancelled or replaced invoice no longer stands for money received.
  async summaryForAdmin(
    query: QueryAdminInvoicesDto,
  ): Promise<AdminInvoiceSummary> {
    const row = await this.adminQuery(query)
      .select('COUNT(*)', 'count')
      .addSelect(
        `COUNT(*) FILTER (WHERE invoice.status = :issued)`,
        'issuedCount',
      )
      .addSelect(
        `COALESCE(SUM(invoice.amountBeforeTax) FILTER (WHERE invoice.status = :issued), 0)`,
        'amountBeforeTax',
      )
      .addSelect(
        `COALESCE(SUM(invoice.vatAmount) FILTER (WHERE invoice.status = :issued), 0)`,
        'vatAmount',
      )
      .addSelect(
        `COALESCE(SUM(invoice.totalAmount) FILTER (WHERE invoice.status = :issued), 0)`,
        'totalAmount',
      )
      .setParameter('issued', InvoiceStatus.ISSUED)
      .getRawOne<Record<keyof AdminInvoiceSummary, string>>();
    return {
      count: Number(row?.count ?? 0),
      issuedCount: Number(row?.issuedCount ?? 0),
      amountBeforeTax: Number(row?.amountBeforeTax ?? 0),
      vatAmount: Number(row?.vatAmount ?? 0),
      totalAmount: Number(row?.totalAmount ?? 0),
    };
  }

  // Sends an issued invoice to the buyer again, now — when they say it
  // never arrived, or the mail job gave up on it.
  async resendEmail(id: number): Promise<void> {
    const invoice = await this.invoiceRepository.findOneBy({ id });
    if (!invoice) throw new NotFoundException(t('invoice.notFound'));
    if (invoice.status !== InvoiceStatus.ISSUED) {
      throw new ConflictException(t('invoice.notIssued'));
    }
    if (!this.mailService.isConfigured()) {
      throw new ServiceUnavailableException(t('invoice.mailUnavailable'));
    }
    try {
      await this.email(invoice);
    } catch (error) {
      this.logger.warn(`Resending invoice id=${id} failed: ${String(error)}`);
      throw new ServiceUnavailableException(t('invoice.mailFailed'));
    }
  }

  private adminQuery(query: QueryAdminInvoicesDto) {
    const qb = this.invoiceRepository.createQueryBuilder('invoice');
    if (query.status) {
      qb.andWhere('invoice.status = :status', { status: query.status });
    }
    if (query.from) {
      qb.andWhere('invoice.issuedAt >= :from', { from: query.from });
    }
    if (query.to) {
      qb.andWhere('invoice.issuedAt < :to', { to: query.to });
    }
    const search = query.search?.trim();
    if (search) {
      // "00000012" or "12" finds invoice number 12.
      const number = /^\d{1,8}$/.test(search) ? Number(search) : null;
      qb.andWhere(
        `(unaccent(LOWER(invoice.buyerName)) LIKE unaccent(LOWER(:search))
          OR LOWER(invoice.buyerEmail) LIKE LOWER(:search)
          OR invoice.lookupCode = UPPER(:code)
          ${number !== null ? 'OR invoice.number = :number' : ''})`,
        { search: `%${search}%`, code: search, number },
      );
    }
    return qb;
  }

  // Emails each newly issued invoice once its transaction has committed.
  // Off while SMTP isn't configured: there would be nowhere to send it.
  @Cron(CronExpression.EVERY_MINUTE)
  async emailIssued(): Promise<void> {
    if (this.isMailing || !this.mailService.isConfigured()) return;
    this.isMailing = true;
    try {
      const invoices = await this.invoiceRepository.find({
        where: {
          emailedAt: IsNull(),
          status: InvoiceStatus.ISSUED,
          createdAt: MoreThan(new Date(Date.now() - MAIL_RETRY_WINDOW_MS)),
        },
        order: { createdAt: 'ASC' },
        take: MAIL_BATCH,
      });
      for (const invoice of invoices) {
        try {
          await this.email(invoice);
        } catch (error) {
          this.logger.warn(
            `Emailing invoice id=${invoice.id} failed: ${String(error)}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(`Invoice mail run failed: ${String(error)}`);
    } finally {
      this.isMailing = false;
    }
  }

  private async email(invoice: Invoice): Promise<void> {
    const pdf = await this.renderPdf(invoice.lookupCode);
    await this.mailService.sendInvoice(invoice.buyerEmail, {
      buyerName: invoice.buyerName,
      series: invoice.series,
      number: formatInvoiceNumber(invoice.number),
      issuedOn: formatInvoiceDate(invoice.issuedAt),
      totalAmount: invoice.totalAmount,
      itemName: invoice.itemName,
      lookupCode: invoice.lookupCode,
      lookupUrl: this.lookupUrl(invoice.lookupCode),
      pdf,
    });
    await this.invoiceRepository.update(invoice.id, { emailedAt: new Date() });
  }

  private async issue(
    manager: EntityManager,
    consultation: Consultation,
    total: number,
    discount: number,
    replaces: Invoice | null,
  ): Promise<Invoice> {
    const issuedAt = new Date();
    const series = invoiceSeries(issuedAt, this.seriesSuffix());
    const vatPercent = this.vatPercent();
    const { amountBeforeTax, vatAmount, discountAmount } = splitDiscountedVat(
      total,
      discount,
      vatPercent,
    );
    const invoice = await manager.save(
      manager.create(Invoice, {
        series,
        number: await this.nextNumber(manager, series),
        lookupCode: newLookupCode(),
        consultationId: consultation.id,
        userId: consultation.userId,
        issuedAt,
        ...this.seller(),
        buyerName: consultation.user.name,
        buyerEmail: consultation.user.email,
        itemName: itemName(consultation),
        amountBeforeTax,
        discountAmount,
        discountLabel: discountAmount > 0 ? discountLabel(consultation) : null,
        vatPercent,
        vatAmount,
        totalAmount: total,
        replacesInvoiceId: replaces?.id ?? null,
      }),
    );
    this.logger.log(
      `Invoice ${series} ${formatInvoiceNumber(invoice.number)} issued for consultation id=${consultation.id}: ${total}`,
    );
    return invoice;
  }

  // The series' next number. The upsert takes the series row's lock, so a
  // concurrent issue waits for this transaction and numbers never repeat
  // or skip.
  private async nextNumber(
    manager: EntityManager,
    series: string,
  ): Promise<number> {
    const rows: { lastNumber: number }[] = await manager.query(
      `INSERT INTO "InvoiceSeries" ("series", "lastNumber") VALUES ($1, 1)
       ON CONFLICT ("series") DO UPDATE SET "lastNumber" = "InvoiceSeries"."lastNumber" + 1
       RETURNING "lastNumber"`,
      [series],
    );
    return rows[0].lastNumber;
  }

  private async findByCodeOrThrow(code: string): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findOneBy({
      lookupCode: normalizeLookupCode(code),
    });
    if (!invoice) throw new NotFoundException(t('invoice.notFound'));
    return invoice;
  }

  private lookupUrl(code: string): string {
    const frontend = this.configService
      .getOrThrow<string>('FRONTEND_URL')
      .replace(/\/$/, '');
    return `${frontend}/invoices/lookup?code=${code}`;
  }

  private seller() {
    const value = (key: string) =>
      this.configService.get<string>(key)?.trim() || null;
    return {
      sellerName: value('INVOICE_SELLER_NAME') ?? DEFAULT_SELLER_NAME,
      sellerTaxCode: value('INVOICE_SELLER_TAX_CODE'),
      sellerAddress: value('INVOICE_SELLER_ADDRESS'),
      sellerPhone: value('INVOICE_SELLER_PHONE'),
      sellerEmail:
        value('INVOICE_SELLER_EMAIL') ??
        value('LEGAL_CONTACT_EMAIL') ??
        DEFAULT_SELLER_EMAIL,
    };
  }

  private seriesSuffix(): string {
    const suffix = this.configService
      .get<string>('INVOICE_SERIES_SUFFIX')
      ?.trim()
      .toUpperCase();
    return suffix && isValidSeriesSuffix(suffix)
      ? suffix
      : DEFAULT_SERIES_SUFFIX;
  }

  private vatPercent(): number {
    const raw = this.configService.get<string>('INVOICE_VAT_PERCENT')?.trim();
    const percent = raw ? Number(raw) : DEFAULT_VAT_PERCENT;
    return Number.isFinite(percent) && percent >= 0 && percent < 100
      ? percent
      : DEFAULT_VAT_PERCENT;
  }
}

// What issuing needs loaded: the buyer, the lawyer's name for the item,
// and the voucher's campaign for the discount line.
const INVOICE_RELATIONS = {
  user: true,
  lawyerProfile: { user: true },
  userVoucher: { campaign: true },
} as const;

// "Voucher LEGAL50K", or the campaign's name for one only handed out.
function discountLabel(consultation: Consultation): string {
  const campaign = consultation.userVoucher?.campaign;
  if (!campaign) return 'Voucher';
  return `Voucher ${campaign.code ?? campaign.name}`.slice(0, 160);
}

// "Dịch vụ tư vấn pháp lý: <service> — Luật sư <name> (lịch hẹn ngày
// dd/mm/yyyy)": what was bought, from whom, and when.
function itemName(consultation: Consultation): string {
  return `Dịch vụ tư vấn pháp lý: ${consultation.serviceName} — Luật sư ${consultation.lawyerProfile.user.name} (lịch hẹn ngày ${formatInvoiceDate(consultation.startAt)})`;
}

function pdfFileName(invoice: Invoice): string {
  return `hoa-don-${invoice.series}-${formatInvoiceNumber(invoice.number)}.pdf`;
}
