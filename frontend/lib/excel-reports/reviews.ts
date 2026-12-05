import { excelSheet, fetchAllRows, type ExcelFilter } from "@/lib/excel-export";
import { interpolate } from "@/lib/i18n/translations";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  AdminReview,
  ReviewAnonymity,
  ReviewVisibility,
} from "@/types/review";

import { personText, type ReportDraft, type Translate } from "./types";

export interface ReviewsShownFilters {
  visibility: ReviewVisibility;
  rating: string;
  anonymity: ReviewAnonymity;
  withComment: boolean;
  search: string;
}

// /admin/reviews: the reviews the page lists, with the real reviewer of an
// anonymous one, as moderation sees them.
export async function reviewsReport(
  t: Translate,
  fetchPage: (
    params: PageQueryParams,
  ) => Promise<PaginatedResponse<AdminReview>>,
  shown: ReviewsShownFilters,
): Promise<ReportDraft> {
  const { rows, total } = await fetchAllRows(fetchPage);
  const filters: ExcelFilter[] = [
    ...(shown.visibility !== "all"
      ? [
          {
            label: t("excelExport.col.visibility"),
            value: t(
              shown.visibility === "hidden"
                ? "adminReviews.tabHidden"
                : "adminReviews.tabVisible",
            ),
          },
        ]
      : []),
    ...(shown.rating !== "all"
      ? [
          {
            label: t("review.filterStars"),
            value: interpolate(t("lawyerPage.stars"), { n: shown.rating }),
          },
        ]
      : []),
    ...(shown.anonymity !== "all"
      ? [
          {
            label: t("adminReviews.anonymity"),
            value: t(
              shown.anonymity === "anonymous"
                ? "adminReviews.anonymous"
                : "adminReviews.named",
            ),
          },
        ]
      : []),
    ...(shown.withComment
      ? [{ label: t("review.withComment"), value: t("excelExport.yes") }]
      : []),
    ...(shown.search
      ? [{ label: t("excelExport.search"), value: shown.search }]
      : []),
  ];
  return {
    title: t("adminReviews.title"),
    fileName: "danh-gia",
    filters,
    sheets: [
      excelSheet({
        name: t("adminReviews.title"),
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
            header: t("review.filterStars"),
            value: (r) => r.rating,
            kind: "number",
          },
          {
            header: t("excelExport.col.comment"),
            value: (r) => r.comment,
            width: 60,
          },
          {
            header: t("excelExport.col.client"),
            value: (r) => personText(t, r.reviewer.name, r.reviewer.isDeleted),
          },
          {
            header: t("excelExport.col.clientEmail"),
            value: (r) => r.reviewer.email,
          },
          {
            header: t("adminReviews.anonymity"),
            value: (r) => (r.isAnonymous ? t("review.anonymousBadge") : ""),
          },
          { header: t("excelExport.col.lawyer"), value: (r) => r.lawyer.name },
          { header: t("excelExport.col.service"), value: (r) => r.serviceName },
          {
            header: t("excelExport.col.consultation"),
            value: (r) => r.consultationSlug,
          },
          {
            header: t("excelExport.col.visibility"),
            value: (r) =>
              t(
                r.isHidden
                  ? "adminReviews.tabHidden"
                  : "adminReviews.tabVisible",
              ),
          },
        ],
      }),
    ],
  };
}
