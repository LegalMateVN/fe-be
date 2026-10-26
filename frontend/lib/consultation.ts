import type { Locale, TranslationKey } from "@/lib/i18n/translations";
import { formatTime } from "@/lib/booking-slots";
import type { ConsultationPerson, ConsultationStatus } from "@/types/consultation";

export const CONSULTATION_STATUS_LABEL: Record<ConsultationStatus, TranslationKey> = {
  requested: "consultation.status.requested",
  confirmed: "consultation.status.confirmed",
  in_progress: "consultation.status.inProgress",
  rejected: "consultation.status.rejected",
  expired: "consultation.status.expired",
  cancelled: "consultation.status.cancelled",
  completed: "consultation.status.completed",
  disputed: "consultation.status.disputed",
};

// Waiting = amber, going ahead = blue/green, over without happening = grey.
export const CONSULTATION_STATUS_CLASS: Record<ConsultationStatus, string> = {
  requested: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  confirmed: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  in_progress: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  completed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  rejected: "bg-muted text-muted-foreground",
  expired: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
  disputed: "bg-destructive/10 text-destructive",
};

// "10:00 – 11:00, Thứ Tư, 28/10/2026"
export function formatConsultationTime(
  startAt: string,
  endAt: string,
  locale: Locale,
): string {
  const start = new Date(startAt);
  const day = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(start);
  return `${formatTime(start, locale)} – ${formatTime(new Date(endAt), locale)}, ${day}`;
}

// A deleted account keeps its consultations but not its name.
export function personName(
  person: ConsultationPerson,
  t: (key: TranslationKey) => string,
): string {
  return person.name ?? t("consultation.deletedAccount");
}
