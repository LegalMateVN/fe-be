"use client";

import { AlertCircle, Loader2, PhoneIncoming, X, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { InstantCountdown } from "@/components/consultation/instant-countdown";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import { formatVnd } from "@/lib/booking-slots";
import { personName } from "@/lib/consultation";
import { interpolate } from "@/lib/i18n/translations";
import { playRing } from "@/lib/ring";
import {
  acceptConsultation,
  getLawyerConsultations,
  rejectConsultation,
} from "@/services/consultation.service";
import { useRealtimeStore } from "@/store/realtime-store";
import type { LawyerConsultation } from "@/types/consultation";

// How often the lawyer's portal looks for instant requests. A request only
// rings for instantResponseSeconds (2 minutes by default), so this has to
// be short; the realtime hint sent with the request makes it immediate on
// top (see ConsultationBookingService.ringLawyer).
const POLL_INTERVAL_MS = 5_000;

// "Someone wants a consultation now" (phase2-data-model.md §4, "Luồng tư
// vấn ngay"), anywhere in the lawyer's portal. Mounted once by the portal
// layout. Accepting starts the consultation and opens it, where the chat
// room is; turning it down refunds the client.
//
// It finds requests by asking the backend, every few seconds and whenever
// the realtime store says something changed (syncTick), so a ring that
// arrives over Agora shows it at once without any change here.
export function IncomingInstantRequest() {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const syncTick = useRealtimeStore((state) => state.syncTick);
  const [requests, setRequests] = useState<LawyerConsultation[]>([]);
  // Closed with "Later": still answerable from the consultations page.
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState<"accept" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Which request we have already made a sound for, so re-polling the
  // same one every few seconds does not ring again.
  const rungFor = useRef<string | null>(null);

  const load = useCallback(() => {
    if (document.visibilityState === "hidden") return;
    getLawyerConsultations({ page: 1, limit: 5, tab: "requests", mode: "instant" })
      .then(({ items }) => setRequests(items.filter((item) => item.actions.canRespond)))
      .catch((err) => logStoreError("instant requests", err));
  }, []);

  useEffect(() => {
    queueMicrotask(load);
    const timer = setInterval(load, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [load, syncTick]);

  const request = requests.find((item) => !dismissed.has(item.slug)) ?? null;

  // Rings once per request, when it first shows. Dismissing with "Later"
  // and answering both leave `rungFor` alone: the same request must not
  // start beeping again from the consultations page.
  useEffect(() => {
    if (!request) return;
    if (rungFor.current === request.slug) return;
    rungFor.current = request.slug;
    playRing();
  }, [request]);

  const answer = async (kind: "accept" | "reject") => {
    if (!request) return;
    setError(null);
    setBusy(kind);
    try {
      if (kind === "accept") {
        await acceptConsultation(request.slug);
        router.push(`/lawyer/consultations/${request.slug}`);
      } else {
        await rejectConsultation(request.slug, "");
      }
      setRequests((items) => items.filter((item) => item.slug !== request.slug));
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("consultation.actionError"));
      load();
    } finally {
      setBusy(null);
    }
  };

  const close = () => {
    if (!request || busy) return;
    setError(null);
    setDismissed((slugs) => new Set(slugs).add(request.slug));
  };

  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && close()}>
      {request && (
        <DialogContent className="sm:max-w-md" data-testid="instant-request-dialog">
          <DialogHeader>
            <span className="mx-auto flex size-12 animate-pulse items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <PhoneIncoming className="size-6" />
            </span>
            <DialogTitle className="text-center">{t("instantRequest.title")}</DialogTitle>
            <DialogDescription className="text-center">
              {interpolate(t("instantRequest.description"), {
                name: personName(request.client, t),
              })}{" "}
              <InstantCountdown
                respondBy={request.respondBy}
                whenOver={t("instantRequest.timeUp")}
              />
            </DialogDescription>
          </DialogHeader>

          <dl className="space-y-2 rounded-xl bg-muted/60 p-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="shrink-0 text-muted-foreground">{t("lawyerPage.summaryService")}</dt>
              <dd className="text-right font-medium">{request.serviceName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="shrink-0 text-muted-foreground">{t("instantRequest.youEarn")}</dt>
              <dd className="text-right font-semibold text-primary">
                {formatVnd(request.lawyerEarning, locale)}
              </dd>
            </div>
          </dl>
          <div>
            <p className="text-sm font-semibold">{t("consultation.problemTitle")}</p>
            <p className="mt-1 line-clamp-4 text-sm whitespace-pre-line text-muted-foreground">
              {request.problemDescription}
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {error}
            </p>
          )}

          <DialogFooter>
            <Button variant="ghost" disabled={busy !== null} onClick={close}>
              <X />
              {t("instantRequest.later")}
            </Button>
            <Button variant="outline" disabled={busy !== null} onClick={() => void answer("reject")}>
              {busy === "reject" && <Loader2 className="animate-spin" />}
              {t("instantRequest.reject")}
            </Button>
            <Button disabled={busy !== null} onClick={() => void answer("accept")}>
              {busy === "accept" ? <Loader2 className="animate-spin" /> : <Zap />}
              {t("instantRequest.accept")}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
