import { ANSWER_STATUS_LABELS, REASON_LABELS } from "@/lib/chat-feedback";
import { excelSheet, fetchAllRows } from "@/lib/excel-export";
import type { AdminChatFeedback } from "@/types/chat-feedback";
import type { FeedbackRating } from "@/types/chat";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";

import type { ReportDraft, Translate } from "./types";

// "[[n]]" citation markers mean nothing outside the chat.
const CITATION_MARKER_RE = /\s?\[\[\d+\]\]/g;

// /admin/chat-feedback: the 👍/👎 of the tab shown with the question and
// answer they were given on — like the page, no technical ids.
export async function chatFeedbackReport(
  t: Translate,
  fetchPage: (
    params: PageQueryParams,
  ) => Promise<PaginatedResponse<AdminChatFeedback>>,
  tab: FeedbackRating | "all",
): Promise<ReportDraft> {
  const { rows, total } = await fetchAllRows(fetchPage);
  return {
    title: t("adminChatFeedback.title"),
    fileName: "gop-y-tra-loi-ai",
    filters:
      tab === "all"
        ? []
        : [
            {
              label: t("excelExport.col.rating"),
              value: t(
                tab === "down"
                  ? "adminChatFeedback.tabDown"
                  : "adminChatFeedback.tabUp",
              ),
            },
          ],
    sheets: [
      excelSheet({
        name: t("adminChatFeedback.title"),
        rows,
        total,
        columns: [
          {
            header: t("excelExport.col.time"),
            value: (r) => r.createdAt,
            kind: "datetime",
          },
          {
            header: t("excelExport.col.rating"),
            value: (r) =>
              t(
                r.rating === "down"
                  ? "adminChatFeedback.tabDown"
                  : "adminChatFeedback.tabUp",
              ),
          },
          {
            header: t("excelExport.col.reason"),
            value: (r) =>
              r.reasonCode ? t(REASON_LABELS[r.reasonCode]) : null,
          },
          {
            header: t("excelExport.col.comment"),
            value: (r) => r.reason,
            width: 40,
          },
          { header: t("excelExport.col.user"), value: (r) => r.user?.name },
          { header: t("excelExport.col.email"), value: (r) => r.user?.email },
          {
            header: t("adminChatFeedback.question"),
            value: (r) => r.question,
            width: 60,
          },
          {
            header: t("adminChatFeedback.answer"),
            value: (r) => r.answer?.replace(CITATION_MARKER_RE, ""),
            width: 80,
          },
          {
            header: t("excelExport.col.answerNote"),
            value: (r) => {
              const key = r.answerStatus
                ? ANSWER_STATUS_LABELS[r.answerStatus]
                : undefined;
              return key ? t(key) : null;
            },
          },
          {
            header: t("excelExport.col.answeredAt"),
            value: (r) => r.answeredAt,
            kind: "datetime",
          },
        ],
      }),
    ],
  };
}
