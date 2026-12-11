// issued → cancelled (the whole price refunded after a dispute) | replaced
// (part of it refunded: a new invoice for what was paid takes its place).
export type InvoiceStatus = "issued" | "cancelled" | "replaced";

// One of a consultation's invoices, on the client's consultation page.
export interface ConsultationInvoice {
  series: string;
  // 8 digits, as printed.
  number: string;
  lookupCode: string;
  issuedAt: string;
  status: InvoiceStatus;
  // VND, VAT included.
  totalAmount: number;
}

// What the public lookup page shows whoever has the code.
export interface PublicInvoice extends ConsultationInvoice {
  cancelledAt: string | null;
  cancelReason: string | null;
  sellerName: string;
  sellerTaxCode: string | null;
  buyerName: string;
  itemName: string;
  // Before VAT, as amountBeforeTax: a voucher's discount (chiết khấu thương
  // mại); the service's own line is amountBeforeTax + discountAmount.
  amountBeforeTax: number;
  discountAmount: number;
  discountLabel: string | null;
  vatPercent: number;
  vatAmount: number;
}

// A row of the admin's invoice list.
export interface AdminInvoice extends PublicInvoice {
  id: number;
  buyerEmail: string;
  consultationSlug: string;
  emailedAt: string | null;
}

// What the admin's filtered list adds up to; amounts count issued invoices
// only (a cancelled or replaced one no longer stands for money received).
export interface AdminInvoiceSummary {
  count: number;
  issuedCount: number;
  amountBeforeTax: number;
  vatAmount: number;
  totalAmount: number;
}

export interface AdminInvoiceFilters {
  status?: InvoiceStatus;
  search?: string;
  // ISO 8601; `to` is exclusive.
  from?: string;
  to?: string;
}
