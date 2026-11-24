"use client";

import { Download, ExternalLink, Receipt } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDate } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import { invoicePdfUrl } from "@/services/invoice.service";
import type { ConsultationInvoice } from "@/types/invoice";

import { InvoiceStatusBadge } from "./invoice-status-badge";

// The consultation's VAT invoices on the client's consultation page, the way
// a shopping site shows an order's invoice in the order's details: issued
// when the consultation completed, then cancelled or replaced if a dispute
// refunded the client. The PDF opens straight from the backend by its
// lookup code (also printed on it, for /invoices/lookup).
export function InvoiceSection({ invoices }: { invoices: ConsultationInvoice[] }) {
  const { t, locale } = useTranslation();

  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm" data-testid="invoice-section">
      <h2 className="flex items-center gap-2 font-semibold">
        <Receipt className="size-5 text-primary" />
        {t("invoice.sectionTitle")}
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{t("invoice.sectionHint")}</p>

      <ul className="mt-4 divide-y rounded-md border">
        {invoices.map((invoice) => {
          const live = invoice.status === "issued";
          return (
            <li
              key={invoice.lookupCode}
              className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center"
              data-testid="invoice-row"
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  {interpolate(t("invoice.number"), {
                    series: invoice.series,
                    number: invoice.number,
                  })}
                  <InvoiceStatusBadge status={invoice.status} />
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {interpolate(t("invoice.issuedOn"), {
                    date: formatDate(invoice.issuedAt, locale),
                  })}
                  {" · "}
                  <span className={cn(live && "font-medium text-foreground")}>
                    {formatVnd(invoice.totalAmount, locale)}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <a
                  href={invoicePdfUrl(invoice.lookupCode)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: live ? "default" : "outline", size: "sm" })}
                >
                  <ExternalLink />
                  {t("invoice.view")}
                </a>
                <a
                  href={invoicePdfUrl(invoice.lookupCode, true)}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <Download />
                  {t("invoice.download")}
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
