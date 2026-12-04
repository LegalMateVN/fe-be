import { excelSheet, fetchAllRows, type ExcelFilter } from "@/lib/excel-export";
import type { TranslationKey } from "@/lib/i18n/translations";
import * as invoiceService from "@/services/invoice.service";
import type { AdminInvoiceFilters, InvoiceStatus } from "@/types/invoice";

import type { ReportDraft, Translate } from "./types";

const STATUS_LABEL: Record<InvoiceStatus, TranslationKey> = {
  issued: "invoice.statusIssued",
  cancelled: "invoice.statusCancelled",
  replaced: "invoice.statusReplaced",
};

// /admin/invoices: the invoice register under the page's filters, with the
// amounts an accountant adds up (before tax, VAT, total).
export async function invoicesReport(
  t: Translate,
  filters: AdminInvoiceFilters,
  // As the admin typed them (the API gets them as instants).
  shown: { search: string; fromDay: string; toDay: string },
): Promise<ReportDraft> {
  const { rows, total } = await fetchAllRows((params) =>
    invoiceService.getAdminInvoices({ ...params, ...filters }),
  );
  const applied: ExcelFilter[] = [
    ...(filters.status
      ? [
          {
            label: t("common.statusLabel"),
            value: t(STATUS_LABEL[filters.status]),
          },
        ]
      : []),
    ...(shown.search
      ? [{ label: t("excelExport.search"), value: shown.search }]
      : []),
    ...(shown.fromDay
      ? [{ label: t("adminInvoices.from"), value: dayText(shown.fromDay) }]
      : []),
    ...(shown.toDay
      ? [{ label: t("adminInvoices.to"), value: dayText(shown.toDay) }]
      : []),
  ];
  return {
    title: t("adminInvoices.title"),
    fileName: "hoa-don",
    filters: applied,
    sheets: [
      excelSheet({
        name: t("adminInvoices.title"),
        rows,
        total,
        columns: [
          { header: t("excelExport.col.series"), value: (r) => r.series },
          {
            header: t("excelExport.col.invoiceNumber"),
            value: (r) => r.number,
          },
          {
            header: t("excelExport.col.issuedAt"),
            value: (r) => r.issuedAt,
            kind: "datetime",
          },
          { header: t("adminInvoices.colBuyer"), value: (r) => r.buyerName },
          { header: t("excelExport.col.email"), value: (r) => r.buyerEmail },
          { header: t("adminInvoices.colItem"), value: (r) => r.itemName },
          {
            header: t("adminInvoices.amountBeforeTax"),
            value: (r) => r.amountBeforeTax,
            kind: "money",
            sum: true,
          },
          {
            header: t("excelExport.col.vatPercent"),
            value: (r) => r.vatPercent,
            kind: "number",
          },
          {
            header: t("adminInvoices.vatAmount"),
            value: (r) => r.vatAmount,
            kind: "money",
            sum: true,
          },
          {
            header: t("adminInvoices.colTotal"),
            value: (r) => r.totalAmount,
            kind: "money",
            sum: true,
          },
          {
            header: t("common.statusLabel"),
            value: (r) => t(STATUS_LABEL[r.status]),
          },
          {
            header: t("excelExport.col.lookupCode"),
            value: (r) => r.lookupCode,
          },
          {
            header: t("excelExport.col.cancelledAt"),
            value: (r) => r.cancelledAt,
            kind: "datetime",
          },
          {
            header: t("excelExport.col.cancelReason"),
            value: (r) => r.cancelReason,
          },
          {
            header: t("excelExport.col.emailedAt"),
            value: (r) => r.emailedAt,
            kind: "datetime",
          },
        ],
      }),
    ],
  };
}

// "2026-12-03" from a date input → "03/12/2026".
function dayText(day: string): string {
  const [year, month, date] = day.split("-");
  return `${date}/${month}/${year}`;
}
