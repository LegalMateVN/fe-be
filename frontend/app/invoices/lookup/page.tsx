"use client";

import { ArrowLeft, Download, ExternalLink, Loader2, Scale, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useEffect, useState } from "react";

import { InvoiceStatusBadge } from "@/components/invoice/invoice-status-badge";
import { buttonVariants, Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDate } from "@/lib/lawyer";
import { invoicePdfUrl, lookUpInvoice } from "@/services/invoice.service";
import type { PublicInvoice } from "@/types/invoice";

// Public invoice lookup, where the QR code printed on every invoice leads
// (/invoices/lookup?code=…): anyone holding the code — the client, their
// accountant — checks the invoice and downloads it, without an account, as on
// an e-invoice provider's lookup page. Outside the site's shell like /legal,
// since a signed-in lawyer or admin must be able to open it too.
export default function InvoiceLookupPage() {
  const { t } = useTranslation();
  useDocumentTitle(`${t("invoice.lookupTitle")} · LegalMateVN`);

  return (
    <div className="min-h-dvh bg-muted/30">
      <LookupHeader />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6">
        <Suspense fallback={null}>
          <InvoiceLookup />
        </Suspense>
      </main>
    </div>
  );
}

function LookupHeader() {
  const { t } = useTranslation();
  const router = useRouter();
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2.5 px-4 py-4 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span className="rounded-lg bg-primary p-1.5">
            <Scale className="size-5 text-primary-foreground" />
          </span>
          <span className="text-lg font-bold">LegalMateVN</span>
        </Link>
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {t("common.back")}
        </button>
      </div>
    </header>
  );
}

function InvoiceLookup() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const code = (useSearchParams().get("code") ?? "").trim().toUpperCase();
  const [input, setInput] = useState(code);
  // What was looked up, and for which code: another code means loading.
  const [result, setResult] = useState<{
    code: string;
    invoice?: PublicInvoice;
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (!code) return;
    let ignore = false;
    lookUpInvoice(code)
      .then((invoice) => {
        if (!ignore) setResult({ code, invoice });
      })
      .catch((error: unknown) => {
        if (!ignore) {
          setResult({ code, error: getApiErrorMessage(error) || t("invoice.lookupError") });
        }
      });
    return () => {
      ignore = true;
    };
    // t only changes with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // The code lives in the URL, so a looked-up invoice can be shared or
  // reloaded like the QR code's link.
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = input.trim().toUpperCase();
    if (next) router.replace(`${pathname}?code=${encodeURIComponent(next)}`);
  };

  const current = result?.code === code ? result : null;
  const loading = Boolean(code) && !current;

  return (
    <>
      <section className="rounded-lg border bg-card p-5 shadow-sm sm:p-6">
        <h1 className="text-xl font-bold">{t("invoice.lookupTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("invoice.lookupHint")}</p>
        <form onSubmit={submit} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="invoice-code">{t("invoice.codeLabel")}</Label>
            <Input
              id="invoice-code"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t("invoice.codePlaceholder")}
              autoComplete="off"
              spellCheck={false}
              maxLength={12}
              className="font-mono uppercase"
            />
          </div>
          <Button type="submit" disabled={!input.trim() || loading}>
            {loading ? <Loader2 className="animate-spin" /> : <Search />}
            {t("invoice.lookupButton")}
          </Button>
        </form>
      </section>

      {current?.error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {current.error}
        </p>
      )}
      {current?.invoice && <InvoiceSummary invoice={current.invoice} />}
    </>
  );
}

function InvoiceSummary({ invoice }: { invoice: PublicInvoice }) {
  const { t, locale } = useTranslation();
  const money = (amount: number) => formatVnd(amount, locale);

  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm sm:p-6" data-testid="invoice-summary">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          {interpolate(t("invoice.number"), { series: invoice.series, number: invoice.number })}
        </h2>
        <InvoiceStatusBadge status={invoice.status} />
      </div>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {interpolate(t("invoice.issuedOn"), { date: formatDate(invoice.issuedAt, locale) })}
      </p>

      {invoice.status !== "issued" && invoice.cancelledAt && (
        <p className="mt-3 rounded-md bg-muted p-3 text-sm">
          {interpolate(t("invoice.cancelledNote"), {
            date: formatDate(invoice.cancelledAt, locale),
            reason: invoice.cancelReason ?? "-",
          })}
        </p>
      )}

      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <Row label={t("invoice.seller")} value={invoice.sellerName} />
        {invoice.sellerTaxCode && <Row label={t("invoice.taxCode")} value={invoice.sellerTaxCode} />}
        <Row label={t("invoice.buyer")} value={invoice.buyerName} />
        <Row label={t("invoice.item")} value={invoice.itemName} />
        <Row label={t("invoice.amountBeforeTax")} value={money(invoice.amountBeforeTax)} />
        <Row
          label={interpolate(t("invoice.vat"), { percent: invoice.vatPercent })}
          value={money(invoice.vatAmount)}
        />
        <Row label={t("invoice.total")} value={money(invoice.totalAmount)} strong />
      </dl>

      <div className="mt-5 flex flex-wrap gap-2">
        <a
          href={invoicePdfUrl(invoice.lookupCode)}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants()}
        >
          <ExternalLink />
          {t("invoice.view")}
        </a>
        <a href={invoicePdfUrl(invoice.lookupCode, true)} className={buttonVariants({ variant: "outline" })}>
          <Download />
          {t("invoice.download")}
        </a>
      </div>
    </section>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={strong ? "font-semibold" : undefined}>{value}</dd>
    </>
  );
}
