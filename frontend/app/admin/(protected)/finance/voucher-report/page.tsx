"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { ExportExcelButton } from "@/components/export/export-excel-button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useExcelExport } from "@/hooks/use-excel-export";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { vietnamDayEnd, vietnamDayStart } from "@/lib/audit-log";
import { formatVnd } from "@/lib/booking-slots";
import {
  campaignLabel,
  monthLabel,
  programmeLabel,
  promotionReportDraft,
} from "@/lib/excel-reports/promotion-report";
import { personText } from "@/lib/excel-reports/types";
import { interpolate } from "@/lib/i18n/translations";
import { CAMPAIGN_STATUS_BADGE, CAMPAIGN_STATUS_LABEL } from "@/lib/promotion";
import * as promotionService from "@/services/promotion.service";
import type { PromotionReport } from "@/types/promotion-report";

// "2026-12-12", today in Vietnam.
function vietnamToday(): string {
  return new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
}

// The first day of the month eleven months back: a year of months.
function yearBack(today: string): string {
  const [year, month] = today.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 - 11, 1));
  return first.toISOString().slice(0, 10);
}

// The promotion reports (accountant-voucher.md V4, § B6–B8), for the
// accountant and the admin alike: what vouchers cost the fund (net of
// refunds) by month and by campaign, the client–lawyer pairs that used
// vouchers together several times, and the platform fee given up to lower
// lawyer fees, by month and by programme. Read-only.
export default function PromotionReportPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("promotionReport.title")} · LegalMateVN`);
  const exportExcel = useExcelExport();
  const [toDay, setToDay] = useState(vietnamToday);
  const [fromDay, setFromDay] = useState(() => yearBack(vietnamToday()));
  // What the last answer was for: the page is loading while it is not
  // for the dates on screen. Set only when an answer comes back.
  const [answer, setAnswer] = useState<{
    key: string;
    report: PromotionReport | null;
    error: string | null;
  } | null>(null);
  const key = `${fromDay}|${toDay}`;
  const isLoading = answer?.key !== key;
  // The last report stays on screen, dimmed, while the next one loads.
  const [report, setReport] = useState<PromotionReport | null>(null);
  const error = answer?.key === key ? answer.error : null;

  useEffect(() => {
    if (!fromDay || !toDay) return;
    let cancelled = false;
    const requested = `${fromDay}|${toDay}`;
    promotionService
      .getPromotionReport(vietnamDayStart(fromDay), vietnamDayEnd(toDay))
      .then((loaded) => {
        if (cancelled) return;
        setReport(loaded);
        setAnswer({ key: requested, report: loaded, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setAnswer({
          key: requested,
          report: null,
          error: getApiErrorMessage(err) || t("promotionReport.loadError"),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [fromDay, toDay, t]);

  const vnd = (amount: number) => formatVnd(amount, locale);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("promotionReport.title")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {t("promotionReport.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label
              htmlFor="report-from"
              className="text-xs text-muted-foreground"
            >
              {t("promotionReport.from")}
            </Label>
            <Input
              id="report-from"
              type="date"
              value={fromDay}
              max={toDay || undefined}
              onChange={(event) => setFromDay(event.target.value)}
              className="w-40"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="report-to" className="text-xs text-muted-foreground">
              {t("promotionReport.to")}
            </Label>
            <Input
              id="report-to"
              type="date"
              value={toDay}
              min={fromDay || undefined}
              onChange={(event) => setToDay(event.target.value)}
              className="w-40"
            />
          </div>
          <ExportExcelButton
            onExport={async () => {
              if (report) {
                await exportExcel(
                  promotionReportDraft(t, report, {
                    from: fromDay,
                    to: toDay,
                  }),
                );
              }
            }}
          />
        </div>
      </div>

      {error && (
        <p
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      {isLoading && !report && (
        <div className="flex justify-center py-12">
          <Loader2 className="size-5 animate-spin text-primary" />
        </div>
      )}

      {report && (
        <div
          className={isLoading ? "space-y-6 opacity-60" : "space-y-6"}
          data-testid="promotion-report"
        >
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Figure
              label={t("promotionReport.voucherCost")}
              value={vnd(report.vouchers.total.cost)}
              hint={interpolate(t("promotionReport.voucherCostHint"), {
                subsidized: vnd(report.vouchers.total.subsidized),
                returned: vnd(report.vouchers.total.returned),
              })}
              testId="figure-voucher-cost"
            />
            <Figure
              label={t("promotionReport.voucherConsultations")}
              value={String(report.vouchers.total.consultations)}
            />
            <Figure
              label={t("promotionReport.waivedTotal")}
              value={vnd(report.feesWaived.total.waived)}
              testId="figure-fee-waived"
            />
            <Figure
              label={t("promotionReport.waivedConsultations")}
              value={String(report.feesWaived.total.consultations)}
            />
          </dl>

          <Section
            title={t("promotionReport.voucherByMonth")}
            hint={t("promotionReport.voucherHint")}
          >
            <ReportTable
              head={[
                t("promotionReport.month"),
                t("promotionReport.subsidized"),
                t("promotionReport.returned"),
                t("promotionReport.cost"),
                t("promotionReport.consultations"),
              ]}
              rows={report.vouchers.byMonth.map((row) => [
                monthLabel(row.month),
                vnd(row.subsidized),
                vnd(row.returned),
                vnd(row.cost),
                row.consultations,
              ])}
              empty={t("promotionReport.empty")}
              testId="voucher-by-month"
            />
          </Section>

          <Section title={t("promotionReport.voucherByCampaign")}>
            <ReportTable
              head={[
                t("promotionReport.campaign"),
                t("promotionReport.budget"),
                t("promotionReport.subsidized"),
                t("promotionReport.returned"),
                t("promotionReport.cost"),
                t("promotionReport.consultations"),
              ]}
              rows={report.vouchers.byCampaign.map((row) => [
                <span key="name" className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{campaignLabel(t, row)}</span>
                  {row.status && (
                    <Badge
                      variant="outline"
                      className={CAMPAIGN_STATUS_BADGE[row.status]}
                    >
                      {t(CAMPAIGN_STATUS_LABEL[row.status])}
                    </Badge>
                  )}
                  {row.capAtPlatformFee === false && (
                    <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-400">
                      {t("promotionReport.capOffBadge")}
                    </Badge>
                  )}
                </span>,
                row.budget === null ? "—" : vnd(row.budget),
                vnd(row.subsidized),
                vnd(row.returned),
                vnd(row.cost),
                row.consultations,
              ])}
              empty={t("promotionReport.empty")}
              testId="voucher-by-campaign"
            />
          </Section>

          <Section
            title={t("promotionReport.pairsTitle")}
            hint={interpolate(t("promotionReport.pairsHint"), {
              min: report.vouchers.pairMinimum,
            })}
          >
            <ReportTable
              head={[
                t("excelExport.col.client"),
                t("excelExport.col.lawyer"),
                t("promotionReport.consultations"),
                t("promotionReport.discount"),
                t("promotionReport.campaigns"),
              ]}
              rows={report.vouchers.pairs.map((row) => [
                <span key="client">
                  <span className="block font-medium">
                    {personText(t, row.clientName, row.clientDeleted)}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {row.clientEmail}
                  </span>
                </span>,
                row.lawyerName,
                row.consultations,
                vnd(row.discount),
                <span key="campaigns" className="font-mono text-xs">
                  {row.campaigns.join(", ")}
                </span>,
              ])}
              empty={t("promotionReport.noPairs")}
              testId="voucher-pairs"
            />
          </Section>

          <Section
            title={t("promotionReport.feeByMonth")}
            hint={t("promotionReport.feeHint")}
          >
            <ReportTable
              head={[
                t("promotionReport.month"),
                t("promotionReport.waived"),
                t("promotionReport.consultations"),
                t("promotionReport.lawyers"),
              ]}
              rows={report.feesWaived.byMonth.map((row) => [
                monthLabel(row.month),
                vnd(row.waived),
                row.consultations,
                row.lawyers,
              ])}
              empty={t("promotionReport.empty")}
              testId="fee-by-month"
            />
          </Section>

          <Section title={t("promotionReport.feeByProgramme")}>
            <ReportTable
              head={[
                t("promotionReport.programme"),
                t("promotionReport.waived"),
                t("promotionReport.consultations"),
                t("promotionReport.lawyers"),
              ]}
              rows={report.feesWaived.byProgramme.map((row) => [
                programmeLabel(t, row),
                vnd(row.waived),
                row.consultations,
                row.lawyers,
              ])}
              empty={t("promotionReport.empty")}
              testId="fee-by-programme"
            />
          </Section>
        </div>
      )}
    </div>
  );
}

function Figure({
  label,
  value,
  hint,
  testId,
}: {
  label: string;
  value: string;
  hint?: string;
  testId?: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-4 shadow-sm" data-testid={testId}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-xl font-semibold">{value}</dd>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

// Text in the first column, figures right-aligned in the others.
function ReportTable({
  head,
  rows,
  empty,
  testId,
}: {
  head: string[];
  rows: ReactNode[][];
  empty: string;
  testId: string;
}) {
  return (
    <div className="rounded-lg border bg-card shadow-sm">
      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      ) : (
        <Table data-testid={testId}>
          <TableHeader>
            <TableRow>
              {head.map((label, index) => (
                <TableHead
                  key={label}
                  className={index === 0 ? undefined : "text-right"}
                >
                  {label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((cells, rowIndex) => (
              <TableRow key={rowIndex}>
                {cells.map((cell, index) => (
                  <TableCell
                    key={index}
                    className={index === 0 ? undefined : "text-right"}
                  >
                    {cell}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
