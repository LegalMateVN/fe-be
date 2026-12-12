"use client";

import { AlertCircle, CalendarCheck, CalendarX, FileCheck2, Loader2, Scale, Star, X } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import {
  BackLink,
  InfoRow,
  type NoticeTone,
  ProblemSection,
  ScheduleRows,
  StatusNotice,
} from "@/components/consultation/consultation-detail-parts";
import { OpenChatCard } from "@/components/consultation/open-chat-card";
import { ConsultationOutcomeView } from "@/components/consultation/consultation-outcome";
import { ConsultationStatusBadge } from "@/components/consultation/consultation-status-badge";
import { InstantCountdown } from "@/components/consultation/instant-countdown";
import { OutcomeDialog } from "@/components/consultation/outcome-dialog";
import { ReasonDialog } from "@/components/consultation/reason-dialog";
import { ReportCard } from "@/components/consultation/report-card";
import { ReviewCard } from "@/components/consultation/review-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AvatarZoom } from "@/components/ui/avatar-zoom";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { personName } from "@/lib/consultation";
import { interpolate, type Locale, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { feeLabel, hasNewLawyerFee } from "@/lib/new-lawyer-fee";
import { cn } from "@/lib/utils";
import * as consultationService from "@/services/consultation.service";
import type { LawyerConsultation, LawyerConsultationDetail } from "@/types/consultation";

type OpenDialog = "reject" | "cancel" | "outcome" | null;

// One consultation in the lawyer portal, with what the lawyer can do next:
// answer a request, cancel an accepted booking, or send the outcome that
// completes it.
export default function LawyerConsultationPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("consultations.detailTitle")} · LegalMateVN`);
  const { slug } = useParams<{ slug: string }>();
  const [consultation, setConsultation] = useState<LawyerConsultationDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isAccepting, setIsAccepting] = useState(false);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  // When the page was loaded: enough to tell whether the time is up.
  const [loadedAt, setLoadedAt] = useState(0);

  const load = useCallback(() => {
    consultationService
      .getLawyerConsultation(slug)
      .then((loaded) => {
        setConsultation(loaded);
        setLoadedAt(Date.now());
      })
      .catch((err: unknown) =>
        setLoadError(getApiErrorMessage(err) || t("consultations.loadError")),
      );
    // t only changes with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    queueMicrotask(load);
  }, [load]);

  const update = (updated: LawyerConsultationDetail) => {
    setConsultation(updated);
    setLoadedAt(Date.now());
    setDialog(null);
  };

  const handleAccept = async () => {
    if (!consultation) return;
    setActionError(null);
    setIsAccepting(true);
    try {
      update(await consultationService.acceptConsultation(consultation.slug));
    } catch (err: unknown) {
      setActionError(getApiErrorMessage(err) || t("consultation.actionError"));
      // It may have expired or changed meanwhile: show what it is now.
      load();
    } finally {
      setIsAccepting(false);
    }
  };

  return (
    <div className="space-y-5">
      <BackLink href="/lawyer/consultations" label={t("lawyerConsultations.title")} />
      {loadError ? (
        <p className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="size-5" />
          {loadError}
        </p>
      ) : !consultation ? (
        <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin text-primary" />
          {t("consultations.loading")}
        </div>
      ) : (
        <>
          <section className="space-y-4 rounded-lg border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <ClientHeader consultation={consultation} />
              <ConsultationStatusBadge status={consultation.status} />
            </div>
            <StatusNotice tone={noticeTone(consultation, loadedAt)}>
              {lawyerNotice(consultation, loadedAt, t, locale)}
            </StatusNotice>
            <dl className="space-y-2.5 text-sm">
              <InfoRow label={t("lawyerPage.summaryService")}>{consultation.serviceName}</InfoRow>
              <ScheduleRows
                startAt={consultation.startAt}
                endAt={consultation.endAt}
                channel={consultation.channel}
              />
              <InfoRow label={t("lawyerConsultations.clientPays")}>
                {formatVnd(consultation.price, locale)}
              </InfoRow>
              <InfoRow label={t("lawyerConsultations.platformFee")}>
                −{formatVnd(consultation.platformFee, locale)}
                <span
                  className={cn(
                    "ml-1.5 text-xs",
                    hasNewLawyerFee(consultation)
                      ? "font-medium text-emerald-700 dark:text-emerald-300"
                      : "text-muted-foreground",
                  )}
                  data-testid="consultation-fee-label"
                >
                  ({feeLabel(consultation, t)})
                </span>
              </InfoRow>
              <InfoRow label={t("lawyerConsultations.earning")}>
                <span className="text-primary" data-testid="consultation-earning">
                  {formatVnd(consultation.lawyerEarning, locale)}
                </span>
              </InfoRow>
            </dl>

            {actionError && (
              <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {actionError}
              </p>
            )}
            <Actions
              consultation={consultation}
              isAccepting={isAccepting}
              onAccept={handleAccept}
              onOpen={(next) => {
                setActionError(null);
                setDialog(next);
              }}
            />
          </section>

          {consultation.conversationSlug && (
            <OpenChatCard
              conversationSlug={consultation.conversationSlug}
              basePath="/lawyer/messages"
            />
          )}
          {consultation.outcome && <ConsultationOutcomeView outcome={consultation.outcome} />}
          {consultation.dispute && (
            <section className="rounded-lg border bg-card p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
                <Scale className="size-5 text-primary" />
                {t("report.lawyerDisputeTitle")}
              </h2>
              <ReportCard report={consultation.dispute} />
            </section>
          )}
          {consultation.review && (
            <section className="rounded-lg border bg-card p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
                <Star className="size-5 text-amber-400" />
                {t("review.clientReview")}
              </h2>
              <ReviewCard review={consultation.review} />
            </section>
          )}
          <ProblemSection text={consultation.problemDescription} />

          {dialog === "reject" && (
            <ReasonDialog
              title={t("lawyerConsultations.rejectTitle")}
              description={t("lawyerConsultations.rejectDescription")}
              confirmLabel={t("lawyerConsultations.reject")}
              onConfirm={async (reason) =>
                update(await consultationService.rejectConsultation(consultation.slug, reason))
              }
              onClose={() => setDialog(null)}
            />
          )}
          {dialog === "cancel" && (
            <ReasonDialog
              required
              title={t("lawyerConsultations.cancelTitle")}
              description={t("lawyerConsultations.cancelDescription")}
              confirmLabel={t("lawyerConsultations.cancelConfirm")}
              onConfirm={async (reason) =>
                update(await consultationService.cancelLawyerConsultation(consultation.slug, reason))
              }
              onClose={() => setDialog(null)}
            />
          )}
          {dialog === "outcome" && (
            <OutcomeDialog
              onSubmit={async (payload) =>
                update(await consultationService.submitConsultationOutcome(consultation.slug, payload))
              }
              onClose={() => setDialog(null)}
            />
          )}
        </>
      )}
    </div>
  );
}

function Actions({
  consultation,
  isAccepting,
  onAccept,
  onOpen,
}: {
  consultation: LawyerConsultation;
  isAccepting: boolean;
  onAccept: () => void;
  onOpen: (dialog: OpenDialog) => void;
}) {
  const { t, locale } = useTranslation();
  const { actions } = consultation;
  if (!actions.canRespond && !actions.canCancel && !actions.canSubmitSummary) return null;
  return (
    <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-end">
      {actions.canCancel && (
        <p className="text-xs text-muted-foreground sm:mr-auto">
          {interpolate(t("consultations.cancelUntil"), {
            time: formatDateTime(actions.cancelDeadline, locale),
          })}
        </p>
      )}
      {actions.canRespond && (
        <>
          <Button variant="outline" disabled={isAccepting} onClick={() => onOpen("reject")}>
            <X />
            {t("lawyerConsultations.reject")}
          </Button>
          <Button disabled={isAccepting} onClick={onAccept}>
            {isAccepting ? <Loader2 className="animate-spin" /> : <CalendarCheck />}
            {t("lawyerConsultations.accept")}
          </Button>
        </>
      )}
      {actions.canCancel && (
        <Button variant="destructive" onClick={() => onOpen("cancel")}>
          <CalendarX />
          {t("lawyerConsultations.cancel")}
        </Button>
      )}
      {actions.canSubmitSummary && (
        <Button onClick={() => onOpen("outcome")}>
          <FileCheck2 />
          {t("lawyerConsultations.outcomeOpen")}
        </Button>
      )}
    </div>
  );
}

function ClientHeader({ consultation }: { consultation: LawyerConsultation }) {
  const { t } = useTranslation();
  const name = personName(consultation.client, t);
  return (
    <div className="flex items-center gap-3">
      <AvatarZoom src={consultation.client.avatarUrl} name={name}>
        <Avatar className="size-12">
          {consultation.client.avatarUrl && (
            <AvatarImage src={consultation.client.avatarUrl} alt={name} />
          )}
          <AvatarFallback className="bg-primary/10 font-semibold text-primary">
            {name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      </AvatarZoom>
      <div>
        <p className="text-xs text-muted-foreground">{t("lawyerConsultations.client")}</p>
        <p className="font-semibold">{name}</p>
      </div>
    </div>
  );
}

function isOverdue(consultation: LawyerConsultation, loadedAt: number): boolean {
  return (
    consultation.status === "awaiting_summary" ||
    (consultation.status === "in_progress" && new Date(consultation.endAt).getTime() <= loadedAt)
  );
}

function noticeTone(consultation: LawyerConsultation, loadedAt: number): NoticeTone {
  if (isOverdue(consultation, loadedAt)) return "warning";
  switch (consultation.status) {
    case "requested":
      return "waiting";
    case "confirmed":
    case "in_progress":
      return "info";
    case "completed":
      return "success";
    case "disputed":
      return "warning";
    default:
      return "muted";
  }
}

function lawyerNotice(
  consultation: LawyerConsultationDetail,
  loadedAt: number,
  t: (key: TranslationKey) => string,
  locale: Locale,
): React.ReactNode {
  const earning = formatVnd(consultation.lawyerEarning, locale);
  const reason = consultation.cancelReason && (
    <p>{interpolate(t("consultations.reason"), { reason: consultation.cancelReason })}</p>
  );
  switch (consultation.status) {
    case "requested":
      if (consultation.mode === "instant") {
        return (
          <p>
            {t("lawyerConsultations.noticeInstantRequested")}{" "}
            <InstantCountdown
              respondBy={consultation.respondBy}
              whenOver={t("instantRequest.timeUp")}
            />
          </p>
        );
      }
      return interpolate(t("lawyerConsultations.noticeRequested"), {
        time: formatDateTime(consultation.respondBy, locale),
      });
    case "confirmed":
      return t("lawyerConsultations.noticeConfirmed");
    case "in_progress":
    case "awaiting_summary":
      return t(
        isOverdue(consultation, loadedAt)
          ? "lawyerConsultations.noticeOverdue"
          : "lawyerConsultations.noticeInProgress",
      );
    case "completed": {
      const refund = consultation.dispute?.refundAmount ?? 0;
      switch (consultation.settlementStatus) {
        case "settled":
          return interpolate(t("lawyerConsultations.noticeSettled"), { amount: earning });
        case "refunded":
          return t("lawyerConsultations.noticeFullyRefunded");
        case "partially_refunded":
          return interpolate(t("lawyerConsultations.noticePartlyRefunded"), {
            refund: formatVnd(refund, locale),
          });
        default:
          return interpolate(t("lawyerConsultations.noticeReleased"), {
            amount: earning,
            time: formatDateTime(consultation.settleAt, locale),
          });
      }
    }
    case "rejected":
      return (
        <>
          <p>{t("lawyerConsultations.noticeRejected")}</p>
          {reason}
        </>
      );
    case "expired":
      return t("lawyerConsultations.noticeExpired");
    case "cancelled":
      return (
        <>
          <p>
            {t(
              consultation.lawyerNoShow
                ? "lawyerConsultations.noticeNoShow"
                : consultation.cancelledBy === "admin"
                  ? "lawyerConsultations.noticeCancelledByAdmin"
                  : consultation.cancelledBy === "lawyer"
                    ? "lawyerConsultations.noticeCancelledByYou"
                    : "lawyerConsultations.noticeCancelledByClient",
            )}
          </p>
          {reason}
        </>
      );
    case "disputed":
      return t("lawyerConsultations.noticeDisputed");
  }
}
