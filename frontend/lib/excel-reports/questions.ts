import { excelSheet } from "@/lib/excel-export";
import type { TranslationKey } from "@/lib/i18n/translations";
import {
  areaName,
  statusLabel,
  UNANSWERED_STATUSES,
} from "@/lib/question-stats";
import * as questionStatsService from "@/services/question-stats.service";
import type { Locale } from "@/store/locale-store";

import type { ReportDraft, Translate } from "./types";

// The most unanswered questions the API gives in one go.
const UNANSWERED_EXPORT_LIMIT = 100;

// /admin/questions: every block of the page for the range picked — the
// totals, how the assistant answered, the areas, the common phrases and
// questions, and what it could not answer.
export async function questionsReport(
  t: Translate,
  locale: Locale,
  days: number | undefined,
  rangeLabel: TranslationKey,
): Promise<ReportDraft> {
  const [stats, unanswered] = await Promise.all([
    questionStatsService.getQuestionStats(days),
    questionStatsService.getUnansweredQuestions(days, UNANSWERED_EXPORT_LIMIT),
  ]);
  const answered = stats.answers.reduce((sum, answer) => sum + answer.count, 0);
  const unansweredTotal = stats.answers
    .filter((answer) => UNANSWERED_STATUSES.includes(answer.status))
    .reduce((sum, answer) => sum + answer.count, 0);

  return {
    title: t("adminQuestions.title"),
    fileName: "cau-hoi-pho-bien",
    filters: [{ label: t("excelExport.col.range"), value: t(rangeLabel) }],
    sheets: [
      excelSheet({
        name: t("excelExport.sheet.overview"),
        rows: [
          [t("adminQuestions.statQuestions"), stats.questions],
          [t("adminQuestions.statSessions"), stats.sessions],
          [t("adminQuestions.statUnanswered"), unansweredTotal],
        ] as [string, number][],
        columns: [
          { header: t("excelExport.col.metric"), value: ([label]) => label },
          {
            header: t("excelExport.col.count"),
            value: ([, value]) => value,
            kind: "number",
          },
        ],
      }),
      excelSheet({
        name: t("adminQuestions.statusTitle"),
        rows: stats.answers,
        columns: [
          {
            header: t("adminQuestions.statusColumn"),
            value: (r) => statusLabel(t, r.status),
          },
          {
            header: t("excelExport.col.count"),
            value: (r) => r.count,
            kind: "number",
            sum: true,
          },
          {
            header: t("excelExport.col.share"),
            value: (r) =>
              answered ? `${((r.count / answered) * 100).toFixed(1)}%` : null,
          },
        ],
      }),
      excelSheet({
        name: t("adminQuestions.areasTitle"),
        rows: stats.areas,
        columns: [
          {
            header: t("adminQuestions.areaColumn"),
            value: (r) => areaName(r, locale),
          },
          {
            header: t("adminQuestions.statQuestions"),
            value: (r) => r.count,
            kind: "number",
            sum: true,
          },
          {
            header: t("adminQuestions.statUnanswered"),
            value: (r) => r.unanswered,
            kind: "number",
            sum: true,
          },
        ],
      }),
      excelSheet({
        name: t("adminQuestions.phrasesTitle"),
        rows: stats.phrases,
        columns: [
          { header: t("adminQuestions.phraseColumn"), value: (r) => r.phrase },
          {
            header: t("adminQuestions.sessionsColumn"),
            value: (r) => r.count,
            kind: "number",
          },
        ],
      }),
      excelSheet({
        name: t("adminQuestions.repeatedTitle"),
        rows: stats.repeated,
        columns: [
          {
            header: t("adminQuestions.questionColumn"),
            value: (r) => r.question,
            width: 80,
          },
          {
            header: t("adminQuestions.timesColumn"),
            value: (r) => r.count,
            kind: "number",
          },
        ],
      }),
      excelSheet({
        name: t("adminQuestions.unansweredTitle"),
        rows: unanswered,
        columns: [
          {
            header: t("adminQuestions.questionColumn"),
            value: (r) => r.question,
            width: 80,
          },
          {
            header: t("adminQuestions.areaColumn"),
            value: (r) =>
              r.areaSlug
                ? areaName(
                    {
                      slug: r.areaSlug,
                      name: r.areaName,
                      nameEn: r.areaNameEn,
                    },
                    locale,
                  )
                : null,
          },
          {
            header: t("adminQuestions.statusColumn"),
            value: (r) => statusLabel(t, r.status),
          },
          {
            header: t("adminQuestions.askedAtColumn"),
            value: (r) => r.askedAt,
            kind: "datetime",
          },
        ],
      }),
    ],
  };
}
