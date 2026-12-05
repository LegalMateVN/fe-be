import type { TranslationKey } from "@/lib/i18n/translations";
import type { Locale } from "@/store/locale-store";

// Shared by /admin/questions and its Excel report.

// The statuses with a line of their own; everything else (clarify,
// out_of_scope, unsafe, prompt_injection, error, service_unavailable,
// unknown) is named by its own label but drawn in the grey slot.
export const STATUS_LABELS: Record<string, TranslationKey> = {
  answered: "adminQuestions.statusAnswered",
  no_context: "adminQuestions.statusNoContext",
  lawyer_info: "adminQuestions.statusLawyerInfo",
  guide: "adminQuestions.statusGuide",
  clarify: "adminQuestions.statusClarify",
  out_of_scope: "adminQuestions.statusOutOfScope",
  unsafe: "adminQuestions.statusUnsafe",
  prompt_injection: "adminQuestions.statusPromptInjection",
  error: "adminQuestions.statusError",
  service_unavailable: "adminQuestions.statusServiceUnavailable",
  unknown: "adminQuestions.statusUnknown",
};

// The answers that mean the assistant could not help — the same list the
// backend counts with (question-stats.rules.ts).
export const UNANSWERED_STATUSES = [
  "no_context",
  "out_of_scope",
  "error",
  "service_unavailable",
];

export function statusLabel(
  t: (key: TranslationKey) => string,
  status: string,
): string {
  const key = STATUS_LABELS[status];
  // A status this build has never heard of still gets a row, under the
  // name the AI service gave it.
  return key ? t(key) : status;
}

export function areaName(
  area: { slug: string; name: string | null; nameEn: string | null },
  locale: Locale,
): string {
  const name = locale === "en" ? (area.nameEn ?? area.name) : area.name;
  return name ?? area.slug;
}
