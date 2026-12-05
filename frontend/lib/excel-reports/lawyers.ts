import { excelSheet, fetchAllRows, type ExcelFilter } from "@/lib/excel-export";
import type { TranslationKey } from "@/lib/i18n/translations";
import { practiceAreaName, VERIFICATION_STATUS_LABEL } from "@/lib/lawyer";
import type { Locale } from "@/store/locale-store";
import type { LawyerAdminListItem } from "@/types/lawyer";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";

import type { ReportDraft, Translate } from "./types";

// /admin/lawyers: the lawyers of the tab shown, with what their review
// checks (licence, bar association, practice areas) and its dates.
export async function lawyersReport(
  t: Translate,
  locale: Locale,
  fetchPage: (
    params: PageQueryParams,
  ) => Promise<PaginatedResponse<LawyerAdminListItem>>,
  // The tab's own label, and the search as sent.
  shown: { tabLabel: TranslationKey | null; search: string },
): Promise<ReportDraft> {
  const { rows, total } = await fetchAllRows(fetchPage);
  const filters: ExcelFilter[] = [
    ...(shown.tabLabel
      ? [{ label: t("common.statusLabel"), value: t(shown.tabLabel) }]
      : []),
    ...(shown.search
      ? [{ label: t("excelExport.search"), value: shown.search }]
      : []),
  ];
  return {
    title: t("adminLawyers.title"),
    fileName: "luat-su",
    filters,
    sheets: [
      excelSheet({
        name: t("adminLawyers.title"),
        rows,
        total,
        columns: [
          {
            header: t("excelExport.col.code"),
            value: (r) => r.id,
            kind: "number",
          },
          { header: t("adminUsers.colName"), value: (r) => r.user.name },
          { header: t("excelExport.col.email"), value: (r) => r.user.email },
          { header: t("common.phone"), value: (r) => r.user.phone },
          {
            header: t("excelExport.col.verification"),
            value: (r) => t(VERIFICATION_STATUS_LABEL[r.verificationStatus]),
          },
          {
            header: t("adminLawyers.tabUpdates"),
            value: (r) =>
              r.hasPendingCredentialUpdate ? t("excelExport.yes") : "",
          },
          {
            header: t("excelExport.col.account"),
            value: (r) =>
              t(
                r.user.isActive ? "common.statusActive" : "common.statusLocked",
              ),
          },
          {
            header: t("excelExport.col.licenseNumber"),
            value: (r) => r.licenseNumber,
          },
          {
            header: t("excelExport.col.barAssociation"),
            value: (r) => r.barAssociation,
          },
          { header: t("excelExport.col.province"), value: (r) => r.province },
          {
            header: t("excelExport.col.practiceAreas"),
            value: (r) =>
              r.practiceAreas
                .map((area) => practiceAreaName(area, locale))
                .join(", "),
            width: 40,
          },
          {
            header: t("adminLawyers.colRegisteredAt"),
            value: (r) => r.createdAt,
            kind: "datetime",
          },
          {
            header: t("adminLawyers.colSubmittedAt"),
            value: (r) => r.submittedAt,
            kind: "datetime",
          },
          {
            header: t("excelExport.col.approvedAt"),
            value: (r) => r.approvedAt,
            kind: "datetime",
          },
          {
            header: t("excelExport.col.profileLink"),
            value: (r) => `${window.location.origin}/lawyers/${r.slug}`,
          },
        ],
      }),
    ],
  };
}
