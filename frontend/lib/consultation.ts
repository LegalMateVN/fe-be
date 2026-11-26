import type { Locale, TranslationKey } from "@/lib/i18n/translations";
import { formatTime } from "@/lib/booking-slots";
import type {
  AdminConsultationEvent,
  ConsultationActor,
  ConsultationPerson,
  ConsultationStatus,
  SettlementStatus,
} from "@/types/consultation";

export const CONSULTATION_STATUS_LABEL: Record<ConsultationStatus, TranslationKey> = {
  requested: "consultation.status.requested",
  confirmed: "consultation.status.confirmed",
  in_progress: "consultation.status.inProgress",
  awaiting_summary: "consultation.status.awaitingSummary",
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
  awaiting_summary: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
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

// Where the money is, in the admin's words (the lawyer's earnings page says
// it from their side).
export const SETTLEMENT_STATUS_LABEL: Record<SettlementStatus, TranslationKey> = {
  held: "adminConsultations.settlement.held",
  released: "adminConsultations.settlement.released",
  settled: "adminConsultations.settlement.settled",
  refunded: "adminConsultations.settlement.refunded",
  partially_refunded: "adminConsultations.settlement.partiallyRefunded",
};

export const SETTLEMENT_STATUS_CLASS: Record<SettlementStatus, string> = {
  held: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  released: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  settled: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  refunded: "bg-muted text-muted-foreground",
  partially_refunded: "bg-muted text-muted-foreground",
};

export const CONSULTATION_ACTOR_LABEL: Record<ConsultationActor, TranslationKey> = {
  client: "adminConsultations.actor.client",
  lawyer: "adminConsultations.actor.lawyer",
  admin: "adminConsultations.actor.admin",
  system: "adminConsultations.actor.system",
};

// How a call ended (phase2-data-model.md §4, "Gọi điện trong phiên"),
// as the log words it.
const CALL_END_REASON_LABEL: Record<string, TranslationKey> = {
  hung_up: "adminConsultations.event.callEnded",
  declined: "adminConsultations.event.callDeclined",
  cancelled: "adminConsultations.event.callCancelled",
  no_answer: "adminConsultations.event.callNoAnswer",
  session_ended: "adminConsultations.event.callSessionEnded",
};

function callLength(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

// One line of the log in words. A type with no label of its own falls
// back to its raw name.
export function describeConsultationEvent(
  event: AdminConsultationEvent,
  t: (key: TranslationKey) => string,
): string {
  const { from, to } = event.metadata;
  switch (event.type) {
    case "status_changed":
      return from
        ? `${t(CONSULTATION_STATUS_LABEL[from as ConsultationStatus])} → ${t(CONSULTATION_STATUS_LABEL[to as ConsultationStatus])}`
        : t(CONSULTATION_STATUS_LABEL[to as ConsultationStatus]);
    case "reminder_sent":
      return t(
        event.metadata.kind === "summary"
          ? "adminConsultations.event.summaryReminder"
          : "adminConsultations.event.startReminder",
      );
    case "summary_submitted":
      return t("adminConsultations.event.summarySubmitted");
    case "user_joined":
      return t("adminConsultations.event.clientJoined");
    case "lawyer_joined":
      return t("adminConsultations.event.lawyerJoined");
    case "call_started":
      return t("adminConsultations.event.callStarted");
    case "call_answered":
      return t("adminConsultations.event.callAnswered");
    case "call_ended": {
      const reason =
        CALL_END_REASON_LABEL[String(event.metadata.endReason)] ??
        "adminConsultations.event.callEnded";
      const seconds = Number(event.metadata.durationSeconds ?? 0);
      // Only a call that was actually talked in has a length worth showing.
      return seconds > 0
        ? `${t(reason)} · ${callLength(seconds)}`
        : t(reason);
    }
    default:
      return event.type;
  }
}
