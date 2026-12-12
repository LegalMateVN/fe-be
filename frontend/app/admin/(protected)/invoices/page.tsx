"use client";

import { AlertCircle, CheckCircle2, ExternalLink, Loader2, Mail, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
import { InvoiceStatusBadge } from "@/components/invoice/invoice-status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useExcelExport } from "@/hooks/use-excel-export";
import { usePaginatedQuery } from "@/hooks/use-paginated-query";
import { useTranslation } from "@/hooks/use-translation";
import { invoicesReport } from "@/lib/excel-reports/invoices";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDate, formatDateTime } from "@/lib/lawyer";
import * as invoiceService from "@/services/invoice.service";
import type {
  AdminInvoice,
  AdminInvoiceFilters,
  AdminInvoiceSummary,
  InvoiceStatus,
} from "@/types/invoice";

type StatusFilter = "all" | InvoiceStatus;

// Every VAT invoice the platform issued (phase2-data-model.md §3.4), like
// A typical admin invoice list: search by buyer, number or lookup code,
// filter by status and issue date, with what the filtered invoices add up
// to. Read-only but for resending one by email — an invoice is cancelled or
// replaced only by deciding a dispute (/admin/reports), so it never drifts
// from the money.
export default function AdminInvoicesPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminInvoices.title")} · LegalMateVN`);

  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 400);
  // yyyy-mm-dd from the date inputs, in the admin's own time zone.
  const [fromDay, setFromDay] = useState("");
  const [toDay, setToDay] = useState("");
  const [summary, setSummary] = useState<AdminInvoiceSummary | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const exportExcel = useExcelExport();

  const filters = useMemo<AdminInvoiceFilters>(
    () => ({
      ...(status === "all" ? {} : { status }),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(fromDay ? { from: startOfDay(fromDay) } : {}),
      // The whole last day is included.
      ...(toDay ? { to: startOfDay(toDay, 1) } : {}),
    }),
    [status, debouncedSearch, fromDay, toDay],
  );

  const { items, meta, page, limit, setPage, isLoading, error } =
    usePaginatedQuery<AdminInvoice>({
      queryFn: (params) => invoiceService.getAdminInvoices({ ...params, ...filters }),
      deps: [filters],
    });

  useEffect(() => {
    let ignore = false;
    invoiceService
      .getAdminInvoiceSummary(filters)
      .then((next) => {
        if (!ignore) setSummary(next);
      })
      .catch((err) => logStoreError("invoice summary", err));
    return () => {
      ignore = true;
    };
  }, [filters]);

  const resend = async (invoice: AdminInvoice) => {
    setNotice(null);
    setResendingId(invoice.id);
    try {
      await invoiceService.resendInvoiceEmail(invoice.id);
      setNotice({
        ok: true,
        text: interpolate(t("adminInvoices.resent"), { email: invoice.buyerEmail }),
      });
    } catch (err: unknown) {
      setNotice({ ok: false, text: getApiErrorMessage(err) || t("adminInvoices.resendError") });
    } finally {
      setResendingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("adminInvoices.title")}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          {t("adminInvoices.subtitle")}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="invoice-summary-cards">
        <SummaryCard
          label={t("adminInvoices.issuedCount")}
          value={summary ? String(summary.issuedCount) : "…"}
          hint={summary ? interpolate(t("adminInvoices.ofTotal"), { count: summary.count }) : undefined}
        />
        <SummaryCard
          label={t("adminInvoices.amountBeforeTax")}
          value={summary ? formatVnd(summary.amountBeforeTax, locale) : "…"}
        />
        <SummaryCard
          label={t("adminInvoices.vatAmount")}
          value={summary ? formatVnd(summary.vatAmount, locale) : "…"}
        />
        <SummaryCard
          label={t("adminInvoices.totalAmount")}
          value={summary ? formatVnd(summary.totalAmount, locale) : "…"}
          strong
        />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("adminInvoices.searchPlaceholder")}
            aria-label={t("adminInvoices.searchPlaceholder")}
            className="pl-8"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="invoice-from" className="text-xs text-muted-foreground">
            {t("adminInvoices.from")}
          </Label>
          <Input
            id="invoice-from"
            type="date"
            value={fromDay}
            max={toDay || undefined}
            onChange={(event) => setFromDay(event.target.value)}
            className="w-40"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="invoice-to" className="text-xs text-muted-foreground">
            {t("adminInvoices.to")}
          </Label>
          <Input
            id="invoice-to"
            type="date"
            value={toDay}
            min={fromDay || undefined}
            onChange={(event) => setToDay(event.target.value)}
            className="w-40"
          />
        </div>
        <FilterSelect
          label={t("common.statusLabel")}
          value={status}
          onValueChange={(value) => setStatus(value as StatusFilter)}
          options={[
            { value: "all", label: t("common.all") },
            { value: "issued", label: t("invoice.statusIssued") },
            { value: "replaced", label: t("invoice.statusReplaced") },
            { value: "cancelled", label: t("invoice.statusCancelled") },
          ]}
        />
        <ExportExcelButton
          onExport={async () =>
            exportExcel(
              await invoicesReport(t, filters, {
                search: debouncedSearch,
                fromDay,
                toDay,
              }),
            )
          }
        />
      </div>

      {notice && (
        <p
          role="status"
          className={
            notice.ok
              ? "flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
              : "flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          }
        >
          {notice.ok ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
          )}
          {notice.text}
        </p>
      )}

      {error ? (
        <p
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {getApiErrorMessage(error) ?? t("adminInvoices.loadError")}
        </p>
      ) : null}

      <div className="rounded-lg border bg-card shadow-sm">
        {isLoading && items.length === 0 ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("adminInvoices.empty")}
          </p>
        ) : (
          <Table data-testid="invoice-table">
            <TableHeader>
              <TableRow>
                <TableHead>{t("adminInvoices.colInvoice")}</TableHead>
                <TableHead>{t("adminInvoices.colBuyer")}</TableHead>
                <TableHead>{t("adminInvoices.colItem")}</TableHead>
                <TableHead className="text-right">{t("adminInvoices.colTotal")}</TableHead>
                <TableHead>{t("common.statusLabel")}</TableHead>
                <TableHead className="text-right">{t("common.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((invoice) => (
                <TableRow key={invoice.id} data-testid="invoice-table-row">
                  <TableCell className="whitespace-nowrap">
                    <span className="block text-sm font-medium">
                      {invoice.series} · {invoice.number}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDate(invoice.issuedAt, locale)}
                    </span>
                    <span className="block font-mono text-xs text-muted-foreground">
                      {invoice.lookupCode}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <span className="block max-w-48 text-sm font-medium">{invoice.buyerName}</span>
                    <span className="block max-w-48 truncate text-xs text-muted-foreground">
                      {invoice.buyerEmail}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <Link
                      href={`/admin/consultations/${invoice.consultationSlug}`}
                      className="line-clamp-2 min-w-48 max-w-72 text-sm hover:underline"
                    >
                      {invoice.itemName}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <span className="block text-sm font-medium">
                      {formatVnd(invoice.totalAmount, locale)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {interpolate(t("invoice.vat"), { percent: invoice.vatPercent })}:{" "}
                      {formatVnd(invoice.vatAmount, locale)}
                    </span>
                    {invoice.discountAmount > 0 && (
                      <span className="block text-xs text-muted-foreground" title={invoice.discountLabel ?? undefined}>
                        {t("invoiceDiscount.short")}: −{formatVnd(invoice.discountAmount, locale)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <InvoiceStatusBadge status={invoice.status} />
                    <span className="mt-1 line-clamp-2 min-w-36 max-w-44 text-xs text-muted-foreground">
                      {invoice.status === "issued"
                        ? invoice.emailedAt
                          ? interpolate(t("adminInvoices.emailed"), {
                              date: formatDateTime(invoice.emailedAt, locale),
                            })
                          : t("adminInvoices.notEmailed")
                        : invoice.cancelReason}
                    </span>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <span className="inline-flex gap-2">
                      <a
                        href={invoiceService.invoicePdfUrl(invoice.lookupCode)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ variant: "outline", className: "h-8 text-xs" })}
                      >
                        <ExternalLink className="size-3.5" />
                        {t("adminInvoices.viewPdf")}
                      </a>
                      {invoice.status === "issued" && (
                        <Button
                          variant="outline"
                          className="h-8 text-xs"
                          disabled={resendingId !== null}
                          onClick={() => void resend(invoice)}
                        >
                          {resendingId === invoice.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Mail className="size-3.5" />
                          )}
                          {t("adminInvoices.resend")}
                        </Button>
                      )}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {meta && meta.total > 0 && (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={limit}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  strong = false,
}: {
  label: string;
  value: string;
  hint?: string;
  strong?: boolean;
}) {
  return (
    <div className="rounded-lg border bg-card p-4 shadow-sm">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={strong ? "mt-1 text-xl font-bold text-primary" : "mt-1 text-xl font-semibold"}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

// Midnight of a yyyy-mm-dd day (plus `addDays`) in the browser's time zone,
// as ISO 8601.
function startOfDay(day: string, addDays = 0): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date + addDays).toISOString();
}
