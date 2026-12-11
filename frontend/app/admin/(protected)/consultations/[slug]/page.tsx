"use client";

import { AlertCircle, ExternalLink, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { AdminOverduePanel } from "@/components/consultation/admin-overdue-panel";
import { AdminPersonText } from "@/components/consultation/admin-person-text";
import { AdminTranscript } from "@/components/consultation/admin-transcript";
import { ConsultationOutcomeView } from "@/components/consultation/consultation-outcome";
import {
  BackLink,
  InfoRow,
  ProblemSection,
  ScheduleRows,
} from "@/components/consultation/consultation-detail-parts";
import { ConsultationStatusBadge } from "@/components/consultation/consultation-status-badge";
import { ReportCard } from "@/components/consultation/report-card";
import { ReviewCard } from "@/components/consultation/review-card";
import { SettlementStatusBadge } from "@/components/consultation/settlement-status-badge";
import { buttonVariants } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { CONSULTATION_ACTOR_LABEL, describeConsultationEvent } from "@/lib/consultation";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { hasNewLawyerFee } from "@/lib/new-lawyer-fee";
import * as consultationService from "@/services/consultation.service";
import type { AdminConsultationDetail } from "@/types/consultation";

// One consultation as the record shows it: both sides, the money, the
// outcome, the log and any reports, and its messages when they are the
// evidence for a decision. The one action is on a consultation past its
// time with no outcome (AdminOverduePanel); a dispute is decided on its
// report page.
export default function AdminConsultationPage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("adminConsultations.detailTitle")} · LegalMateVN Admin`);
  const { slug } = useParams<{ slug: string }>();
  const [consultation, setConsultation] = useState<AdminConsultationDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    consultationService
      .getAdminConsultation(slug)
      .then(setConsultation)
      .catch((err: unknown) =>
        setLoadError(getApiErrorMessage(err) || t("adminConsultations.loadError")),
      );
    // t only changes with the locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (loadError) {
    return (
      <div className="space-y-4">
        <BackLink href="/admin/consultations" label={t("adminConsultations.title")} />
        <p className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="size-5" />
          {loadError}
        </p>
      </div>
    );
  }
  if (!consultation) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" />
        {t("adminConsultations.loading")}
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="admin-consultation-detail">
      <BackLink href="/admin/consultations" label={t("adminConsultations.title")} />
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-1 text-2xl font-bold">{consultation.serviceName}</h1>
        <ConsultationStatusBadge status={consultation.status} />
        <SettlementStatusBadge status={consultation.settlementStatus} />
      </div>

      {consultation.overdueSince && (
        <AdminOverduePanel consultation={consultation} onCancelled={setConsultation} />
      )}

      <section className="rounded-lg border bg-card p-5 shadow-sm">
        <dl className="space-y-2.5 text-sm">
          <InfoRow label={t("adminConsultations.client")}>
            <span className="break-all">
              <AdminPersonText person={consultation.client} />
            </span>
          </InfoRow>
          <InfoRow label={t("adminConsultations.lawyer")}>
            <span className="break-all">
              <AdminPersonText person={consultation.lawyer} />
            </span>
          </InfoRow>
          <InfoRow label={t("adminConsultations.mode")}>
            {t(consultation.mode === "instant" ? "lawyerPage.modeInstant" : "lawyerPage.modeScheduled")}
          </InfoRow>
          <ScheduleRows
            startAt={consultation.startAt}
            endAt={consultation.endAt}
            channel={consultation.channel}
          />
          <InfoRow label={t("adminConsultations.createdAt")}>
            {formatDateTime(consultation.createdAt, locale)}
          </InfoRow>
          {consultation.status === "requested" && (
            <InfoRow label={t("adminConsultations.respondBy")}>
              {formatDateTime(consultation.respondBy, locale)}
            </InfoRow>
          )}
          {consultation.completedAt && (
            <InfoRow label={t("adminConsultations.completedAt")}>
              {formatDateTime(consultation.completedAt, locale)}
            </InfoRow>
          )}
          {consultation.cancelledBy && (
            <InfoRow label={t("adminConsultations.cancelledBy")}>
              {t(CONSULTATION_ACTOR_LABEL[consultation.cancelledBy])}
            </InfoRow>
          )}
          {consultation.cancelReason && (
            <InfoRow label={t("adminConsultations.cancelReason")}>
              <span className="whitespace-pre-line">{consultation.cancelReason}</span>
            </InfoRow>
          )}
        </dl>
      </section>

      <section className="rounded-lg border bg-card p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">{t("adminConsultations.money")}</h2>
        <dl className="space-y-2.5 text-sm" data-testid="consultation-money">
          <InfoRow label={t("adminConsultations.price")}>{formatVnd(consultation.price, locale)}</InfoRow>
          {consultation.discountAmount > 0 && (
            <>
              <InfoRow
                label={
                  consultation.voucher
                    ? interpolate(t("consultationVoucher.discountNamed"), {
                        name: consultation.voucher.code ?? consultation.voucher.name,
                      })
                    : t("consultationVoucher.discount")
                }
              >
                −{formatVnd(consultation.discountAmount, locale)}
                <span className="ml-1.5 text-xs text-muted-foreground">{t("consultationVoucher.fundPaid")}</span>
              </InfoRow>
              <InfoRow label={t("consultationVoucher.clientPaid")}>
                {formatVnd(consultation.paidAmount, locale)}
              </InfoRow>
            </>
          )}
          <InfoRow
            label={interpolate(t("adminConsultations.fee"), {
              percent: consultation.platformFeePercent,
            })}
          >
            {formatVnd(consultation.platformFee, locale)}
            {hasNewLawyerFee(consultation) && (
              <span className="ml-1.5 text-xs text-muted-foreground">
                {consultation.feePromotionName
                  ? interpolate(t("feePromotion.adminNote"), {
                      name: consultation.feePromotionName,
                      standard: consultation.standardFeePercent,
                    })
                  : interpolate(t("newLawyerFee.adminNote"), {
                      standard: consultation.standardFeePercent,
                    })}
              </span>
            )}
          </InfoRow>
          <InfoRow label={t("adminConsultations.lawyerEarning")}>
            {formatVnd(consultation.lawyerEarning, locale)}
          </InfoRow>
          {consultation.settleAt && (
            <InfoRow label={t("adminConsultations.settleAt")}>
              {formatDateTime(consultation.settleAt, locale)}
            </InfoRow>
          )}
        </dl>
      </section>

      <ProblemSection text={consultation.problemDescription} />
      {consultation.outcome && <ConsultationOutcomeView outcome={consultation.outcome} />}

      {consultation.transcriptAvailable && <AdminTranscript slug={consultation.slug} />}

      {consultation.reports.length > 0 && (
        <section className="space-y-3 rounded-lg border bg-card p-5 shadow-sm">
          <h2 className="text-lg font-semibold">{t("adminConsultations.reports")}</h2>
          {consultation.reports.map((report) => (
            <div key={report.id} className="space-y-2">
              <ReportCard report={report} />
              <div className="flex justify-end">
                <Link
                  href={`/admin/reports/${report.id}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <ExternalLink />
                  {t("adminConsultations.openReport")}
                </Link>
              </div>
            </div>
          ))}
        </section>
      )}

      {consultation.review && (
        <section className="space-y-3 rounded-lg border bg-card p-5 shadow-sm">
          <h2 className="text-lg font-semibold">{t("adminConsultations.review")}</h2>
          <ReviewCard review={consultation.review} />
        </section>
      )}

      <section className="rounded-lg border bg-card p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">{t("adminConsultations.log")}</h2>
        {consultation.events.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("adminConsultations.logEmpty")}</p>
        ) : (
          <ol className="space-y-3 border-l pl-4" data-testid="consultation-log">
            {consultation.events.map((event, index) => (
              <li key={index} className="relative text-sm">
                <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-background bg-primary" />
                <p className="font-medium">{describeConsultationEvent(event, t)}</p>
                <p className="text-xs text-muted-foreground">
                  {t(CONSULTATION_ACTOR_LABEL[event.actor])} · {formatDateTime(event.createdAt, locale)}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
