import { Invoice } from './entities/invoice.entity';
import { InvoiceStatus } from './enums/invoice.enums';
import { formatInvoiceNumber } from './invoice-format';

// What the lookup page shows whoever has the code.
export interface PublicInvoiceResponse {
  series: string;
  // 8 digits, as printed.
  number: string;
  lookupCode: string;
  issuedAt: Date;
  status: InvoiceStatus;
  cancelledAt: Date | null;
  cancelReason: string | null;
  sellerName: string;
  sellerTaxCode: string | null;
  buyerName: string;
  itemName: string;
  // VND. amountBeforeTax is after a voucher's discount, which is shown
  // before VAT (0 and null without one).
  amountBeforeTax: number;
  discountAmount: number;
  discountLabel: string | null;
  vatPercent: number;
  vatAmount: number;
  totalAmount: number;
}

// On the client's consultation page: its invoices, newest first (a replaced
// or cancelled one stays listed, marked so).
export type ConsultationInvoice = Pick<
  PublicInvoiceResponse,
  'series' | 'number' | 'lookupCode' | 'issuedAt' | 'status' | 'totalAmount'
>;

export function toPublicInvoiceResponse(
  invoice: Invoice,
): PublicInvoiceResponse {
  return {
    series: invoice.series,
    number: formatInvoiceNumber(invoice.number),
    lookupCode: invoice.lookupCode,
    issuedAt: invoice.issuedAt,
    status: invoice.status,
    cancelledAt: invoice.cancelledAt,
    cancelReason: invoice.cancelReason,
    sellerName: invoice.sellerName,
    sellerTaxCode: invoice.sellerTaxCode,
    buyerName: invoice.buyerName,
    itemName: invoice.itemName,
    amountBeforeTax: invoice.amountBeforeTax,
    discountAmount: invoice.discountAmount,
    discountLabel: invoice.discountLabel,
    vatPercent: invoice.vatPercent,
    vatAmount: invoice.vatAmount,
    totalAmount: invoice.totalAmount,
  };
}

// A row of the admin's invoice list.
export interface AdminInvoice extends PublicInvoiceResponse {
  id: number;
  buyerEmail: string;
  consultationSlug: string;
  // Null until the mail job (or the admin's resend) got it out.
  emailedAt: Date | null;
}

// What the admin's filtered list adds up to; amounts count issued invoices
// only.
export interface AdminInvoiceSummary {
  count: number;
  issuedCount: number;
  amountBeforeTax: number;
  vatAmount: number;
  totalAmount: number;
}

export function toAdminInvoice(
  invoice: Invoice,
  consultationSlug: string,
): AdminInvoice {
  return {
    id: invoice.id,
    ...toPublicInvoiceResponse(invoice),
    buyerEmail: invoice.buyerEmail,
    consultationSlug,
    emailedAt: invoice.emailedAt,
  };
}

export function toConsultationInvoice(invoice: Invoice): ConsultationInvoice {
  return {
    series: invoice.series,
    number: formatInvoiceNumber(invoice.number),
    lookupCode: invoice.lookupCode,
    issuedAt: invoice.issuedAt,
    status: invoice.status,
    totalAmount: invoice.totalAmount,
  };
}
