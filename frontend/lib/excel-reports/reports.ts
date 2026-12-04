import { CONSULTATION_STATUS_LABEL } from "@/lib/consultation";
import { excelSheet, fetchAllRows, type ExcelFilter } from "@/lib/excel-export";
import { REPORT_CATEGORY_LABEL, REPORT_STATUS_LABEL } from "@/lib/report";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  AdminReport,
  ReportCategory,
  ReportStatusFilter,
} from "@/types/report";

import { personText, type ReportDraft, type Translate } from "./types";

// /admin/reports: the reports and disputes of the tab and filters shown,
// with how each was settled and any money given back.
export async function reportsReport(
  t: Translate,
  fetchPage: (
    params: PageQueryParams,
  ) => Promise<PaginatedResponse<AdminReport>>,
  shown: {
    status: ReportStatusFilter;
    category: ReportCategory | "all";
    search: string;
  },
): Promise<ReportDraft> {
  const { rows, total } = await fetchAllRows(fetchPage);
  const filters: ExcelFilter[] = [
    {
      label: t("common.statusLabel"),
      value: t(
        shown.status === "open"
          ? "adminReports.tabOpen"
          : "adminReports.tabClosed",
      ),
    },
    ...(shown.category !== "all"
      ? [
          {
            label: t("adminReports.category"),
            value: t(REPORT_CATEGORY_LABEL[shown.category]),
          },
        ]
      : []),
    ...(shown.search
      ? [{ label: t("excelExport.search"), value: shown.search }]
      : []),
  ];
  const named = (p: { name: string; isDeleted: boolean }) =>
    personText(t, p.name, p.isDeleted);

  return {
    title: t("adminReports.title"),
    fileName: "bao-cao-khieu-nai",
    filters,
    sheets: [
      excelSheet({
        name: t("adminReports.title"),
        rows,
        total,
        columns: [
          {
            header: t("excelExport.col.code"),
            value: (r) => r.id,
            kind: "number",
          },
          {
            header: t("excelExport.col.time"),
            value: (r) => r.createdAt,
            kind: "datetime",
          },
          {
            header: t("adminReports.category"),
            value: (r) => t(REPORT_CATEGORY_LABEL[r.category]),
          },
          {
            header: t("common.statusLabel"),
            value: (r) => t(REPORT_STATUS_LABEL[r.status]),
          },
          {
            header: t("excelExport.col.reporter"),
            value: (r) => named(r.reporter),
          },
          {
            header: t("excelExport.col.clientEmail"),
            value: (r) => r.reporter.email,
          },
          {
            header: t("excelExport.col.lawyer"),
            value: (r) => named(r.lawyer),
          },
          {
            header: t("excelExport.col.lawyerEmail"),
            value: (r) => r.lawyer.email,
          },
          {
            header: t("excelExport.col.consultation"),
            value: (r) => r.consultation.slug,
          },
          {
            header: t("excelExport.col.service"),
            value: (r) => r.consultation.serviceName,
          },
          {
            header: t("excelExport.col.consultationStatus"),
            value: (r) => t(CONSULTATION_STATUS_LABEL[r.consultation.status]),
          },
          {
            header: t("excelExport.col.price"),
            value: (r) => r.consultation.price,
            kind: "money",
            sum: true,
          },
          {
            header: t("excelExport.col.description"),
            value: (r) => r.description,
            width: 60,
          },
          {
            header: t("excelExport.col.adminNote"),
            value: (r) => r.adminNote,
            width: 40,
          },
          {
            header: t("excelExport.col.refund"),
            value: (r) => r.refundAmount,
            kind: "money",
            sum: true,
          },
          {
            header: t("excelExport.col.processedAt"),
            value: (r) => r.resolvedAt,
            kind: "datetime",
          },
        ],
      }),
    ],
  };
}
