"use client";

import { AlertCircle, ArrowLeft, Eye, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { ConsultationOutcomeView } from "@/components/consultation/consultation-outcome";
import { ConsultationStatusBadge } from "@/components/consultation/consultation-status-badge";
import { InfoRow, ScheduleRows } from "@/components/consultation/consultation-detail-parts";
import { ReportCard } from "@/components/consultation/report-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { REPORT_CATEGORY_LABEL } from "@/lib/report";
import { cn } from "@/lib/utils";
import * as reportService from "@/services/report.service";
import type { AdminReport } from "@/types/report";

type Decision = "refund" | "dismiss" | "resolve";

// One report and the consultation it's about, with the decision. A dispute
// is either dismissed (the lawyer keeps the earning) or upheld with a
// refund, which comes back 90/10 from the lawyer's pending earning and the
// platform's fee — the split is shown before confirming.
export default function AdminReportPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminReports.detailTitle")} · LegalMateVN Admin`);
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<AdminReport | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(() => {
    reportService
      .getAdminReport(id)
      .then(setReport)
      .catch((err: unknown) => setLoadError(getApiErrorMessage(err) || t("adminReports.loadError")));
    // t only changes with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    queueMicrotask(load);
  }, [load]);

  if (loadError) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
        <AlertCircle className="size-5" />
        {loadError}
      </p>
    );
  }
  if (!report) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" />
        {t("adminReports.loading")}
      </div>
    );
  }

  const { consultation } = report;
  const isOpen = report.status === "open" || report.status === "reviewing";

  return (
    <div className="space-y-5">
      <Link
        href="/admin/reports"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {t("adminReports.title")}
      </Link>
      <h1 className="text-2xl font-bold">{t(REPORT_CATEGORY_LABEL[report.category])}</h1>

      <section className="space-y-4 rounded-lg border bg-card p-5 shadow-sm">
        <dl className="space-y-2.5 text-sm">
          <InfoRow label={t("adminReports.reporter")}>
            {report.reporter.name} · {report.reporter.email}
            {report.reporter.isDeleted && ` (${t("consultation.deletedAccount")})`}
          </InfoRow>
          <InfoRow label={t("booking.lawyer")}>
            {report.lawyer.name} · {report.lawyer.email}
          </InfoRow>
        </dl>
        <ReportCard report={report} />
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{t("adminReports.consultation")}</h2>
          <div className="flex items-center gap-3">
            <ConsultationStatusBadge status={consultation.status} />
            <Link
              href={`/admin/consultations/${consultation.slug}`}
              className="text-sm font-medium text-primary hover:underline"
            >
              {t("adminConsultations.viewConsultation")}
            </Link>
          </div>
        </div>
        <dl className="space-y-2.5 text-sm">
          <InfoRow label={t("lawyerPage.summaryService")}>{consultation.serviceName}</InfoRow>
          <ScheduleRows startAt={consultation.startAt} endAt={consultation.endAt} channel={consultation.channel} />
          <InfoRow label={t("lawyerConsultations.clientPays")}>{formatVnd(consultation.price, locale)}</InfoRow>
          {consultation.discountAmount > 0 && (
            <>
              <InfoRow label={t("consultationVoucher.discount")}>
                −{formatVnd(consultation.discountAmount, locale)}
              </InfoRow>
              <InfoRow label={t("consultationVoucher.clientPaid")}>{formatVnd(consultation.paidAmount, locale)}</InfoRow>
            </>
          )}
          <InfoRow label={t("adminReports.lawyerEarning")}>
            {formatVnd(consultation.lawyerEarning, locale)}
          </InfoRow>
          <InfoRow label={t("lawyerConsultations.platformFee")}>
            {formatVnd(consultation.platformFee, locale)}
          </InfoRow>
          {consultation.settleAt && (
            <InfoRow label={t("adminReports.settleAt")}>{formatDateTime(consultation.settleAt, locale)}</InfoRow>
          )}
        </dl>
        <div>
          <p className="text-sm font-semibold">{t("consultation.problemTitle")}</p>
          <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">
            {consultation.problemDescription}
          </p>
        </div>
      </section>
      {consultation.outcome && <ConsultationOutcomeView outcome={consultation.outcome} />}

      {isOpen ? (
        <DecisionForm report={report} onDone={setReport} />
      ) : (
        <p className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
          {interpolate(t("adminReports.closedAt"), { time: formatDateTime(report.resolvedAt, locale) })}
        </p>
      )}
    </div>
  );
}

function DecisionForm({ report, onDone }: { report: AdminReport; onDone: (report: AdminReport) => void }) {
  const { t, locale } = useTranslation();
  const isDispute = report.category === "dispute_refund";
  // At most what the client paid: a voucher's discount was never theirs.
  const { paidAmount: price, discountAmount, lawyerEarning, platformFee } = report.consultation;
  const [decision, setDecision] = useState<Decision | null>(null);
  const [amount, setAmount] = useState(String(price));
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = Number(amount);
  const amountValid = Number.isInteger(parsed) && parsed >= 1 && parsed <= price;
  // With a voucher the fund gets back r × its discount too, taken from the
  // lawyer and the platform like the client's part (§ B5).
  const toPromotion = amountValid ? promotionShare(parsed, price, discountAmount) : 0;
  const split = amountValid ? splitRefund(parsed + toPromotion, lawyerEarning, platformFee) : null;
  const choices: { value: Decision; label: TranslationKey; hint: TranslationKey }[] = isDispute
    ? [
        { value: "refund", label: "adminReports.decisionRefund", hint: "adminReports.decisionRefundHint" },
        { value: "dismiss", label: "adminReports.decisionDismissDispute", hint: "adminReports.decisionDismissDisputeHint" },
      ]
    : [
        { value: "resolve", label: "adminReports.decisionResolve", hint: "adminReports.decisionResolveHint" },
        { value: "dismiss", label: "adminReports.decisionDismiss", hint: "adminReports.decisionDismissHint" },
      ];

  const run = async (action: () => Promise<AdminReport>) => {
    setError(null);
    setIsSaving(true);
    try {
      onDone(await action());
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("consultation.actionError"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = () => {
    if (!decision) {
      setError(t("adminReports.decisionRequired"));
      return;
    }
    if (!note.trim()) {
      setError(t("adminReports.noteRequired"));
      return;
    }
    if (decision === "refund" && !amountValid) {
      setError(interpolate(t("adminReports.amountRange"), { max: formatVnd(price, locale) }));
      return;
    }
    void run(() =>
      reportService.resolveReport(report.id, {
        outcome: decision === "dismiss" ? "dismissed" : "resolved",
        adminNote: note.trim(),
        refundAmount: decision === "refund" ? parsed : undefined,
      }),
    );
  };

  return (
    <section className="space-y-4 rounded-lg border bg-card p-5 shadow-sm" data-testid="report-decision">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{t("adminReports.decisionTitle")}</h2>
        {report.status === "open" && (
          <Button variant="outline" size="sm" disabled={isSaving} onClick={() => run(() => reportService.reviewReport(report.id))}>
            <Eye />
            {t("adminReports.takeIt")}
          </Button>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
        {choices.map((choice) => (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={decision === choice.value}
            onClick={() => setDecision(choice.value)}
            className={cn(
              "rounded-lg border p-3 text-left transition-colors",
              decision === choice.value ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/40",
            )}
          >
            <span className="block text-sm font-medium">{t(choice.label)}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{t(choice.hint)}</span>
          </button>
        ))}
      </div>
      {decision === "refund" && (
        <div className="space-y-1.5">
          <Label htmlFor="refund-amount">{t("adminReports.refundAmount")}</Label>
          <Input
            id="refund-amount"
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/\D/g, ""))}
            className="max-w-48"
          />
          {split && (
            <p className="text-xs text-muted-foreground" data-testid="refund-split">
              {interpolate(t("adminReports.refundSplit"), {
                lawyer: formatVnd(split.fromLawyer, locale),
                platform: formatVnd(split.fromPlatform, locale),
                kept: formatVnd(split.settled, locale),
              })}
              {toPromotion > 0 &&
                ` ${interpolate(t("consultationVoucher.refundToFund"), { amount: formatVnd(toPromotion, locale) })}`}
            </p>
          )}
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="admin-note">{t("adminReports.note")}</Label>
        <Textarea
          id="admin-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={1000}
          placeholder={t("adminReports.notePlaceholder")}
          className="min-h-20 text-sm"
        />
      </div>
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button disabled={isSaving} onClick={handleSubmit}>
          {isSaving && <Loader2 className="animate-spin" />}
          {t("adminReports.confirm")}
        </Button>
      </div>
    </section>
  );
}

// The backend's splitDisputeRefund (wallet-dispute.ts), for the preview
// only: the lawyer's part rounded to whole VND, the platform the rest.
// r × discountAmount with r = amount / paid, to whole VND; all of it on a
// full refund (backend splitVoucherDisputeRefund).
function promotionShare(amount: number, paid: number, discount: number) {
  if (discount <= 0) return 0;
  if (amount === paid) return discount;
  const two = BigInt(2);
  return Number((BigInt(amount) * BigInt(discount) * two + BigInt(paid)) / (two * BigInt(paid)));
}

function splitRefund(amount: number, lawyerEarning: number, platformFee: number) {
  // BigInt(2), not 2n: the frontend targets ES2017.
  const two = BigInt(2);
  const price = BigInt(lawyerEarning + platformFee);
  const fromLawyer = Number((BigInt(amount) * BigInt(lawyerEarning) * two + price) / (two * price));
  return { fromLawyer, fromPlatform: amount - fromLawyer, settled: lawyerEarning - fromLawyer };
}
