"use client";

import { AlertCircle, CalendarX, Flag, Loader2, Pencil, Scale, Star, Zap } from "lucide-react";
import Link from "next/link";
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
import { InstantCountdown } from "@/components/consultation/instant-countdown";
import { LawyerAbsenceCard } from "@/components/consultation/lawyer-absence-card";
import { ConsultationOutcomeView } from "@/components/consultation/consultation-outcome";
import { ConsultationStatusBadge } from "@/components/consultation/consultation-status-badge";
import { ReasonDialog } from "@/components/consultation/reason-dialog";
import { RebookCard } from "@/components/consultation/rebook-card";
import { ReportCard } from "@/components/consultation/report-card";
import { ReportDialog } from "@/components/consultation/report-dialog";
import { ReviewCard } from "@/components/consultation/review-card";
import { ReviewForm } from "@/components/consultation/review-form";
import { RequireClient } from "@/components/consultation/require-client";
import { InvoiceSection } from "@/components/invoice/invoice-section";
import { INSTANT_LAWYERS_HREF } from "@/components/site/site-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AvatarZoom } from "@/components/ui/avatar-zoom";
import { Button, buttonVariants } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { personName } from "@/lib/consultation";
import { interpolate, type Locale, type TranslationKey } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import {
  cancelMyConsultation,
  createReview,
  getMyConsultation,
  updateReview,
} from "@/services/consultation.service";
import { createReport } from "@/services/report.service";
import { useRealtimeStore } from "@/store/realtime-store";
import type {
  ClientConsultation,
  ClientConsultationDetail,
  ConsultationReview,
} from "@/types/consultation";

// How often a ringing instant request is checked for the lawyer's answer.
const INSTANT_POLL_INTERVAL_MS = 3_000;

export default function MyConsultationPage() {
  return (
    <RequireClient>
      <div className="bg-muted/40 text-foreground">
        <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-24 sm:px-6 sm:pb-6 lg:px-8">
          <MyConsultation />
        </div>
      </div>
    </RequireClient>
  );
}

function MyConsultation() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("consultations.detailTitle")} · LegalMateVN`);
  const { slug } = useParams<{ slug: string }>();
  const [consultation, setConsultation] = useState<ClientConsultationDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const load = useCallback(() => {
    getMyConsultation(slug)
      .then(setConsultation)
      .catch((err: unknown) =>
        setLoadError(getApiErrorMessage(err) || t("consultations.loadError")),
      );
    // t only changes with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    queueMicrotask(load);
  }, [load]);

  // While an instant request rings, the answer may come any second: check
  // every few seconds, and at once on a realtime nudge.
  const isRinging =
    consultation?.mode === "instant" && consultation.status === "requested";
  const syncTick = useRealtimeStore((state) => state.syncTick);
  useEffect(() => {
    if (!isRinging) return;
    queueMicrotask(load);
    const timer = setInterval(load, INSTANT_POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isRinging, syncTick, load]);

  return (
    <div className="space-y-5">
      <BackLink href="/consultations" label={t("consultations.title")} />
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
              <LawyerHeader consultation={consultation} />
              <ConsultationStatusBadge status={consultation.status} />
            </div>
            <StatusNotice tone={noticeTone(consultation)}>
              {clientNotice(consultation, t, locale)}
            </StatusNotice>
            <dl className="space-y-2.5 text-sm">
              <InfoRow label={t("lawyerPage.summaryService")}>{consultation.serviceName}</InfoRow>
              <ScheduleRows
                startAt={consultation.startAt}
                endAt={consultation.endAt}
                channel={consultation.channel}
              />
              {consultation.discountAmount > 0 && (
                <>
                  <InfoRow label={t("consultationVoucher.price")}>{formatVnd(consultation.price, locale)}</InfoRow>
                  <InfoRow
                    label={
                      consultation.voucher
                        ? interpolate(t("consultationVoucher.discountNamed"), {
                            name: consultation.voucher.code ?? consultation.voucher.name,
                          })
                        : t("consultationVoucher.discount")
                    }
                  >
                    <span className="text-emerald-700 dark:text-emerald-400" data-testid="consultation-discount">
                      −{formatVnd(consultation.discountAmount, locale)}
                    </span>
                  </InfoRow>
                </>
              )}
              <InfoRow label={t("consultations.paid")}>
                <span data-testid="consultation-price">{formatVnd(consultation.paidAmount, locale)}</span>
              </InfoRow>
            </dl>
            {consultation.mode === "instant" &&
              (consultation.status === "rejected" || consultation.status === "expired") && (
                <Link
                  href={INSTANT_LAWYERS_HREF}
                  className={buttonVariants({ variant: "outline", className: "w-full sm:w-auto" })}
                >
                  <Zap />
                  {t("consultations.findAnotherLawyer")}
                </Link>
              )}
            {consultation.actions.canCancel && (
              <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  {consultation.actions.cancelDeadline
                    ? interpolate(t("consultations.cancelUntil"), {
                        time: formatDateTime(consultation.actions.cancelDeadline, locale),
                      })
                    : t("consultations.cancelInstantHint")}
                </p>
                <Button variant="destructive" onClick={() => setIsCancelling(true)}>
                  <CalendarX />
                  {t(consultation.mode === "instant" ? "consultations.withdraw" : "consultations.cancel")}
                </Button>
              </div>
            )}
          </section>

          {consultation.attendance && !consultation.attendance.lawyerPresent && (
            <LawyerAbsenceCard
              consultation={consultation}
              attendance={consultation.attendance}
              onCancelled={setConsultation}
            />
          )}
          {consultation.conversationSlug && (
            <OpenChatCard
              conversationSlug={consultation.conversationSlug}
              basePath="/messages"
            />
          )}
          {consultation.rebook && (
            <RebookCard
              lawyerSlug={consultation.lawyer.slug}
              rebook={consultation.rebook}
            />
          )}
          {consultation.outcome && <ConsultationOutcomeView outcome={consultation.outcome} />}
          {consultation.invoices.length > 0 && <InvoiceSection invoices={consultation.invoices} />}
          {(consultation.canReview || consultation.review) && (
            <ReviewSection
              consultation={consultation}
              onSaved={(review) => setConsultation({ ...consultation, review, canReview: false })}
            />
          )}
          {(consultation.canReport || consultation.canDispute || consultation.reports.length > 0) && (
            <ReportsSection consultation={consultation} onFiled={load} />
          )}
          <ProblemSection text={consultation.problemDescription} />
        </>
      )}

      {isCancelling && consultation && (
        <ReasonDialog
          title={t("consultations.cancelTitle")}
          description={interpolate(t("consultations.cancelDescription"), {
            amount: formatVnd(consultation.paidAmount, locale),
          })}
          confirmLabel={t("consultations.cancelConfirm")}
          onConfirm={async (reason) => {
            setConsultation(await cancelMyConsultation(consultation.slug, reason));
            setIsCancelling(false);
          }}
          onClose={() => setIsCancelling(false)}
        />
      )}
    </div>
  );
}

// Disputing the consultation (money back) and reporting the lawyer (to the
// admins only), each in its own block with what the client already filed
// there, so the two never read as one list.
function ReportsSection({
  consultation,
  onFiled,
}: {
  consultation: ClientConsultationDetail;
  onFiled: () => void;
}) {
  const { t, locale } = useTranslation();
  const [dialog, setDialog] = useState<"report" | "dispute" | null>(null);
  const disputes = consultation.reports.filter((report) => report.category === "dispute_refund");
  const reports = consultation.reports.filter((report) => report.category !== "dispute_refund");
  // A completed consultation says so when its dispute window is over.
  const showDisputes =
    consultation.canDispute || disputes.length > 0 || consultation.status === "completed";
  const showReports = consultation.canReport || reports.length > 0;
  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm" data-testid="reports-section">
      <h2 className="text-lg font-semibold">{t("report.sectionTitle")}</h2>
      <div className="mt-4 divide-y">
        {showDisputes && (
          <ReportBlock
            testId="disputes-block"
            icon={<Scale className="size-5 text-destructive" />}
            title={t("report.disputeSectionTitle")}
            hint={
              consultation.canDispute
                ? interpolate(t("report.disputeHint"), {
                    time: formatDateTime(consultation.disputeDeadline, locale),
                  })
                : disputes.length === 0
                  ? t("report.disputeClosed")
                  : null
            }
            filed={disputes}
            action={
              consultation.canDispute && (
                <Button variant="destructive" onClick={() => setDialog("dispute")}>
                  <Scale />
                  {t("report.disputeOpen")}
                </Button>
              )
            }
          />
        )}
        {showReports && (
          <ReportBlock
            testId="lawyer-reports-block"
            icon={<Flag className="size-5 text-muted-foreground" />}
            title={t("report.reportTitle")}
            hint={t("report.reportHint")}
            filed={reports}
            action={
              consultation.canReport && (
                <Button variant="outline" onClick={() => setDialog("report")}>
                  <Flag />
                  {t("report.reportOpen")}
                </Button>
              )
            }
          />
        )}
      </div>
      {dialog && (
        <ReportDialog
          kind={dialog}
          description={
            dialog === "dispute"
              ? interpolate(t("report.disputeDescription"), {
                  amount: formatVnd(consultation.paidAmount, locale),
                })
              : t("report.reportDescription")
          }
          onSubmit={async (payload) => {
            await createReport(consultation.slug, payload);
            setDialog(null);
            onFiled();
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  );
}

// One kind of filing: what it is for, what was filed, the button.
function ReportBlock({
  testId,
  icon,
  title,
  hint,
  filed,
  action,
}: {
  testId: string;
  icon: React.ReactNode;
  title: string;
  hint: string | null;
  filed: ClientConsultationDetail["reports"];
  action: React.ReactNode;
}) {
  return (
    <div className="space-y-3 py-4 first:pt-0 last:pb-0" data-testid={testId}>
      <div>
        <h3 className="flex items-center gap-2 font-medium">
          {icon}
          {title}
        </h3>
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {filed.map((report) => (
        <ReportCard key={report.id} report={report} />
      ))}
      {action && <div className="flex sm:justify-end">{action}</div>}
    </div>
  );
}

// The client's say on how it went: a form until they've reviewed, then
// their review with an edit button.
function ReviewSection({
  consultation,
  onSaved,
}: {
  consultation: ClientConsultationDetail;
  onSaved: (review: ConsultationReview) => void;
}) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const { review } = consultation;
  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm" data-testid="review-section">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Star className="size-5 text-amber-400" />
            {t(review ? "review.yourReview" : "review.title")}
          </h2>
          {!review && <p className="mt-1 text-sm text-muted-foreground">{t("review.prompt")}</p>}
        </div>
        {review && !isEditing && (
          <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
            <Pencil />
            {t("review.edit")}
          </Button>
        )}
      </div>
      <div className="mt-4">
        {review && !isEditing ? (
          <ReviewCard review={review} />
        ) : (
          <ReviewForm
            initial={review ?? undefined}
            onCancel={review ? () => setIsEditing(false) : undefined}
            onSubmit={async (payload) => {
              const saved = review
                ? await updateReview(consultation.slug, payload)
                : await createReview(consultation.slug, payload);
              setIsEditing(false);
              onSaved(saved);
            }}
          />
        )}
      </div>
    </section>
  );
}

function LawyerHeader({ consultation }: { consultation: ClientConsultation }) {
  const { t } = useTranslation();
  const { lawyer } = consultation;
  const name = personName(lawyer, t);
  return (
    <div className="flex items-center gap-3">
      <AvatarZoom src={lawyer.avatarUrl} name={name}>
        <Avatar className="size-12">
          {lawyer.avatarUrl && <AvatarImage src={lawyer.avatarUrl} alt={name} />}
          <AvatarFallback className="bg-primary/10 font-semibold text-primary">
            {name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      </AvatarZoom>
      <div>
        <p className="text-xs text-muted-foreground">{t("booking.lawyer")}</p>
        {lawyer.name ? (
          <Link href={`/lawyers/${lawyer.slug}`} className="font-semibold hover:text-primary">
            {name}
          </Link>
        ) : (
          <p className="font-semibold">{name}</p>
        )}
      </div>
    </div>
  );
}

function noticeTone(consultation: ClientConsultation): NoticeTone {
  switch (consultation.status) {
    case "requested":
      return "waiting";
    case "confirmed":
    case "in_progress":
    case "awaiting_summary":
      return "info";
    case "completed":
      return "success";
    case "disputed":
      return "warning";
    default:
      return "muted";
  }
}

function clientNotice(
  consultation: ClientConsultation,
  t: (key: TranslationKey) => string,
  locale: Locale,
): React.ReactNode {
  const amount = formatVnd(consultation.paidAmount, locale);
  const refunded = interpolate(t("consultations.refunded"), { amount });
  const reason = consultation.cancelReason && (
    <p>{interpolate(t("consultations.reason"), { reason: consultation.cancelReason })}</p>
  );
  switch (consultation.status) {
    case "requested":
      if (consultation.mode === "instant") {
        return (
          <p>
            {t("consultations.noticeInstantRequested")}{" "}
            <InstantCountdown
              respondBy={consultation.respondBy}
              whenOver={t("consultations.noticeInstantRunningOut")}
            />
          </p>
        );
      }
      return interpolate(t("consultations.noticeRequested"), {
        time: formatDateTime(consultation.respondBy, locale),
      });
    case "confirmed":
      return t("consultations.noticeConfirmed");
    case "in_progress":
      return t("consultations.noticeInProgress");
    case "awaiting_summary":
      return t("consultations.noticeAwaitingSummary");
    case "completed":
      return (
        <>
          <p>
            {interpolate(t("consultations.noticeCompleted"), {
              time: formatDateTime(consultation.completedAt, locale),
            })}
          </p>
          {(consultation.settlementStatus === "refunded" ||
            consultation.settlementStatus === "partially_refunded") && (
            <p>{t("consultations.noticeDisputeRefunded")}</p>
          )}
        </>
      );
    case "rejected":
      return (
        <>
          <p>{t("consultations.noticeRejected")}</p>
          {reason}
          <p>{refunded}</p>
        </>
      );
    case "expired":
      return (
        <>
          <p>
            {t(
              consultation.mode === "instant"
                ? "consultations.noticeInstantExpired"
                : "consultations.noticeExpired",
            )}
          </p>
          <p>{refunded}</p>
        </>
      );
    case "cancelled":
      return (
        <>
          <p>
            {t(
              consultation.lawyerNoShow
                ? "consultations.noticeLawyerNoShow"
                : consultation.cancelledBy === "admin"
                  ? "consultations.noticeCancelledByAdmin"
                  : consultation.cancelledBy === "lawyer"
                    ? "consultations.noticeCancelledByLawyer"
                    : "consultations.noticeCancelledByYou",
            )}
          </p>
          {reason}
          <p>{refunded}</p>
        </>
      );
    case "disputed":
      return t("consultations.noticeDisputed");
  }
}
