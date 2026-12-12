"use client";

import { Loader2, UserX } from "lucide-react";
import { useEffect, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { cancelForAbsentLawyer } from "@/services/consultation.service";
import type { ClientConsultationDetail, ConsultationAttendance } from "@/types/consultation";

// The longest delay setTimeout honours (about 24.8 days).
const MAX_DELAY_MS = 2 ** 31 - 1;

// A running consultation whose lawyer has not turned up yet — no message,
// no call (phase2-data-model.md §4, "Vắng mặt"). Until cancelFrom it says
// when the client may give up; from then on it offers to cancel with
// everything back, which counts as the lawyer's no-show. Shown only while
// the lawyer is absent: their first message or call takes it away on the
// next refresh of the page.
export function LawyerAbsenceCard({
  consultation,
  attendance,
  onCancelled,
}: {
  consultation: ClientConsultationDetail;
  attendance: ConsultationAttendance;
  onCancelled: (next: ClientConsultationDetail) => void;
}) {
  const { t, locale } = useTranslation();
  const cancelFrom = Date.parse(attendance.cancelFrom);
  const [open, setOpen] = useState(attendance.canCancel);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Opens on time without a reload; the backend checks again on the press.
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(
      () => setOpen(true),
      Math.min(Math.max(cancelFrom - Date.now(), 0), MAX_DELAY_MS),
    );
    return () => clearTimeout(timer);
  }, [open, cancelFrom]);

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      onCancelled(await cancelForAbsentLawyer(consultation.slug));
      setConfirming(false);
    } catch (caught) {
      setError(getApiErrorMessage(caught) ?? t("consultations.absenceCancelFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      data-testid="lawyer-absence"
      className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-5 text-amber-900 shadow-sm sm:flex-row sm:items-center dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-medium">
          <UserX className="size-5 shrink-0" />
          {t("consultations.absenceTitle")}
        </p>
        <p className="mt-1 text-sm">
          {open
            ? interpolate(t("consultations.absenceCancellable"), {
                amount: formatVnd(consultation.paidAmount, locale),
              })
            : interpolate(t("consultations.absenceWaiting"), {
                time: formatDateTime(attendance.cancelFrom, locale),
              })}
        </p>
        {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
      </div>
      {open && (
        <Button
          variant="destructive"
          data-testid="lawyer-absence-cancel"
          onClick={() => setConfirming(true)}
        >
          {t("consultations.absenceCancel")}
        </Button>
      )}

      <AlertDialog open={confirming} onOpenChange={(next) => !busy && setConfirming(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("consultations.absenceConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {interpolate(t("consultations.absenceConfirmDescription"), {
                amount: formatVnd(consultation.paidAmount, locale),
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              data-testid="lawyer-absence-confirm"
              disabled={busy}
              onClick={(event) => {
                // Stays open until the answer: a refusal is shown in it.
                event.preventDefault();
                void cancel();
              }}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("consultations.absenceCancel")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
