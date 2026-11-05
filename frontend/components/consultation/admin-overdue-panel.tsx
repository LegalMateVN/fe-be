"use client";

import { CircleSlash } from "lucide-react";
import { useState } from "react";

import { StatusNotice } from "@/components/consultation/consultation-detail-parts";
import { ReasonDialog } from "@/components/consultation/reason-dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { cancelAdminConsultation } from "@/services/consultation.service";
import type { AdminConsultationDetail } from "@/types/consultation";

// A consultation past its time with no outcome (phase2-data-model.md §7).
// Whether the lawyer opened the room decides what is left to do: one who
// never did is cancelled and refunded by the noShow run on its own; one
// who did and still sent nothing is the admin's call, made after reading
// the messages below — cancel with a full refund, or leave it for the
// lawyer to send the outcome.
export function AdminOverduePanel({
  consultation,
  onCancelled,
}: {
  consultation: AdminConsultationDetail;
  onCancelled: (consultation: AdminConsultationDetail) => void;
}) {
  const { t, locale } = useTranslation();
  const [isCancelling, setIsCancelling] = useState(false);
  const joined = consultation.events.find((event) => event.type === "lawyer_joined");

  return (
    <section className="space-y-4 rounded-lg border bg-card p-5 shadow-sm" data-testid="admin-overdue">
      <StatusNotice tone="waiting">
        <p>
          {interpolate(t("adminConsultations.overdueDetail"), {
            time: formatDateTime(consultation.overdueSince, locale),
          })}
        </p>
        <p>
          {joined
            ? interpolate(t("adminConsultations.lawyerJoinedAt"), {
                time: formatDateTime(joined.createdAt, locale),
              })
            : t("adminConsultations.lawyerNeverJoined")}
        </p>
      </StatusNotice>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">{t("adminConsultations.cancelHint")}</p>
        <Button variant="destructive" onClick={() => setIsCancelling(true)}>
          <CircleSlash />
          {t("adminConsultations.cancelRefund")}
        </Button>
      </div>

      {isCancelling && (
        <ReasonDialog
          title={t("adminConsultations.cancelTitle")}
          description={interpolate(t("adminConsultations.cancelDescription"), {
            amount: formatVnd(consultation.price, locale),
          })}
          confirmLabel={t("adminConsultations.cancelConfirm")}
          required
          reasonLabel={t("adminConsultations.cancelReasonLabel")}
          onConfirm={async (reason) => {
            onCancelled(await cancelAdminConsultation(consultation.slug, reason));
            setIsCancelling(false);
          }}
          onClose={() => setIsCancelling(false)}
        />
      )}
    </section>
  );
}
