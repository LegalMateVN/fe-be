import { excelSheet } from "@/lib/excel-export";
import { CAMPAIGN_STATUS_LABEL } from "@/lib/promotion";
import type { PromotionReport } from "@/types/promotion-report";

import { personText, type ReportDraft, type Translate } from "./types";

// "12/2026" from "2026-12".
export function monthLabel(month: string): string {
  const [year, number] = month.split("-");
  return `${number}/${year}`;
}

export function campaignLabel(
  t: Translate,
  row: PromotionReport["vouchers"]["byCampaign"][number],
): string {
  if (row.campaignId === null) return t("promotionReport.noCampaign");
  const name = row.name ?? `#${row.campaignId}`;
  return row.code ? `${name} (${row.code})` : name;
}

export function programmeLabel(
  t: Translate,
  row: PromotionReport["feesWaived"]["byProgramme"][number],
): string {
  return row.name ?? t("promotionReport.newLawyerFee");
}

// /admin/finance/voucher-report as a workbook: one sheet per table of the
// page, for the range on screen.
export function promotionReportDraft(
  t: Translate,
  report: PromotionReport,
  range: { from: string; to: string },
): ReportDraft {
  const { vouchers, feesWaived } = report;
  return {
    title: t("promotionReport.title"),
    fileName: "bao-cao-khuyen-mai",
    filters: [
      {
        label: t("promotionReport.range"),
        value: `${range.from} – ${range.to}`,
      },
      // How the figures are counted, so the file reads right on its own.
      {
        label: t("promotionReport.note"),
        value: `${t("promotionReport.voucherHint")} ${t("promotionReport.feeHint")}`,
      },
    ],
    sheets: [
      excelSheet({
        name: t("promotionReport.voucherByMonth"),
        rows: vouchers.byMonth,
        columns: [
          { header: t("promotionReport.month"), value: (r) => monthLabel(r.month) },
          { header: t("promotionReport.subsidized"), value: (r) => r.subsidized, kind: "money", sum: true },
          { header: t("promotionReport.returned"), value: (r) => r.returned, kind: "money", sum: true },
          { header: t("promotionReport.cost"), value: (r) => r.cost, kind: "money", sum: true },
          { header: t("promotionReport.consultations"), value: (r) => r.consultations, kind: "number", sum: true },
        ],
      }),
      excelSheet({
        name: t("promotionReport.voucherByCampaign"),
        rows: vouchers.byCampaign,
        columns: [
          { header: t("promotionReport.campaign"), value: (r) => campaignLabel(t, r) },
          {
            header: t("excelExport.col.status"),
            value: (r) => (r.status ? t(CAMPAIGN_STATUS_LABEL[r.status]) : ""),
          },
          { header: t("promotionReport.budget"), value: (r) => r.budget, kind: "money" },
          {
            header: t("promotionReport.capOff"),
            value: (r) => (r.capAtPlatformFee === false ? t("promotionReport.capOffYes") : ""),
          },
          { header: t("promotionReport.subsidized"), value: (r) => r.subsidized, kind: "money", sum: true },
          { header: t("promotionReport.returned"), value: (r) => r.returned, kind: "money", sum: true },
          { header: t("promotionReport.cost"), value: (r) => r.cost, kind: "money", sum: true },
          { header: t("promotionReport.consultations"), value: (r) => r.consultations, kind: "number", sum: true },
        ],
      }),
      excelSheet({
        name: t("promotionReport.pairsSheet"),
        rows: vouchers.pairs,
        columns: [
          {
            header: t("excelExport.col.client"),
            value: (r) => personText(t, r.clientName, r.clientDeleted),
          },
          { header: t("promotionReport.email"), value: (r) => r.clientEmail },
          { header: t("excelExport.col.lawyer"), value: (r) => r.lawyerName },
          { header: t("promotionReport.consultations"), value: (r) => r.consultations, kind: "number" },
          { header: t("promotionReport.discount"), value: (r) => r.discount, kind: "money" },
          { header: t("promotionReport.campaigns"), value: (r) => r.campaigns.join(", ") },
        ],
      }),
      excelSheet({
        name: t("promotionReport.feeByMonth"),
        rows: feesWaived.byMonth,
        columns: [
          { header: t("promotionReport.month"), value: (r) => monthLabel(r.month) },
          { header: t("promotionReport.waived"), value: (r) => r.waived, kind: "money", sum: true },
          { header: t("promotionReport.consultations"), value: (r) => r.consultations, kind: "number", sum: true },
          { header: t("promotionReport.lawyers"), value: (r) => r.lawyers, kind: "number" },
        ],
      }),
      excelSheet({
        name: t("promotionReport.feeByProgramme"),
        rows: feesWaived.byProgramme,
        columns: [
          { header: t("promotionReport.programme"), value: (r) => programmeLabel(t, r) },
          { header: t("promotionReport.waived"), value: (r) => r.waived, kind: "money", sum: true },
          { header: t("promotionReport.consultations"), value: (r) => r.consultations, kind: "number", sum: true },
          { header: t("promotionReport.lawyers"), value: (r) => r.lawyers, kind: "number" },
        ],
      }),
    ],
  };
}
