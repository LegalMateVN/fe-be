import {
  CONSULTATION_STATUS_LABEL,
  SETTLEMENT_STATUS_LABEL,
} from "@/lib/consultation";
import { excelSheet, fetchAllRows, type ExcelFilter } from "@/lib/excel-export";
import type {
  AdminConsultation,
  AdminConsultationPerson,
  ConsultationStatus,
  SettlementStatus,
} from "@/types/consultation";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";

import { personText, type ReportDraft, type Translate } from "./types";

export interface ConsultationsShownFilters {
  overdueOnly: boolean;
  status: ConsultationStatus | "all";
  settlement: SettlementStatus | "all";
  mode: "scheduled" | "instant" | "all";
  search: string;
}

// /admin/consultations: every consultation the page lists (its own query,
// so tab and filters match), with the money each one moved.
export async function consultationsReport(
  t: Translate,
  fetchPage: (
    params: PageQueryParams,
  ) => Promise<PaginatedResponse<AdminConsultation>>,
  shown: ConsultationsShownFilters,
): Promise<ReportDraft> {
  const { rows, total } = await fetchAllRows(fetchPage);
  const filters: ExcelFilter[] = [
    ...(shown.overdueOnly
      ? [
          {
            label: t("adminConsultations.title"),
            value: t("adminConsultations.tabOverdue"),
          },
        ]
      : []),
    ...(!shown.overdueOnly && shown.status !== "all"
      ? [
          {
            label: t("adminConsultations.status"),
            value: t(CONSULTATION_STATUS_LABEL[shown.status]),
          },
        ]
      : []),
    ...(!shown.overdueOnly && shown.settlement !== "all"
      ? [
          {
            label: t("adminConsultations.settlementFilter"),
            value: t(SETTLEMENT_STATUS_LABEL[shown.settlement]),
          },
        ]
      : []),
    ...(shown.mode !== "all"
      ? [
          {
            label: t("adminConsultations.mode"),
            value: modeText(t, shown.mode),
          },
        ]
      : []),
    ...(shown.search
      ? [{ label: t("excelExport.search"), value: shown.search }]
      : []),
  ];
  const person = (p: AdminConsultationPerson) =>
    personText(t, p.name, p.isDeleted);

  return {
    title: t("adminConsultations.title"),
    fileName: "tu-van",
    filters,
    sheets: [
      excelSheet({
        name: t("adminConsultations.title"),
        rows,
        total,
        columns: [
          { header: t("excelExport.col.code"), value: (r) => r.slug },
          {
            header: t("excelExport.col.createdAt"),
            value: (r) => r.createdAt,
            kind: "datetime",
          },
          {
            header: t("adminConsultations.mode"),
            value: (r) => modeText(t, r.mode),
          },
          {
            header: t("excelExport.col.channel"),
            value: (r) =>
              t(
                r.channel === "call"
                  ? "lawyerPage.channelChatAndCall"
                  : "lawyerPage.channelChatOnly",
              ),
          },
          { header: t("excelExport.col.service"), value: (r) => r.serviceName },
          {
            header: t("excelExport.col.client"),
            value: (r) => person(r.client),
          },
          {
            header: t("excelExport.col.clientEmail"),
            value: (r) => r.client.email,
          },
          {
            header: t("excelExport.col.lawyer"),
            value: (r) => person(r.lawyer),
          },
          {
            header: t("excelExport.col.lawyerEmail"),
            value: (r) => r.lawyer.email,
          },
          {
            header: t("excelExport.col.start"),
            value: (r) => r.startAt,
            kind: "datetime",
          },
          {
            header: t("excelExport.col.end"),
            value: (r) => r.endAt,
            kind: "datetime",
          },
          {
            header: t("adminConsultations.status"),
            value: (r) => t(CONSULTATION_STATUS_LABEL[r.status]),
          },
          {
            header: t("adminConsultations.settlementFilter"),
            value: (r) => t(SETTLEMENT_STATUS_LABEL[r.settlementStatus]),
          },
          {
            header: t("excelExport.col.price"),
            value: (r) => r.price,
            kind: "money",
            sum: true,
          },
          {
            header: t("excelExport.col.platformFee"),
            value: (r) => r.platformFee,
            kind: "money",
            sum: true,
          },
          {
            header: t("excelExport.col.lawyerEarning"),
            value: (r) => r.lawyerEarning,
            kind: "money",
            sum: true,
          },
          {
            header: t("excelExport.col.completedAt"),
            value: (r) => r.completedAt,
            kind: "datetime",
          },
          {
            header: t("excelExport.col.cancelReason"),
            value: (r) => r.cancelReason,
          },
          {
            header: t("adminConsultations.tabOverdue"),
            value: (r) => (r.overdueSince ? t("excelExport.yes") : ""),
          },
        ],
      }),
    ],
  };
}

function modeText(t: Translate, mode: "scheduled" | "instant"): string {
  return t(
    mode === "instant" ? "lawyerPage.modeInstant" : "lawyerPage.modeScheduled",
  );
}
