"use client";

import { AlertCircle, CalendarCheck, CalendarDays, CircleCheck, Loader2, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatTime, formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { formatDateTime } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import { createConsultation, createInstantConsultation } from "@/services/consultation.service";
import { getMyWallet } from "@/services/wallet.service";
import type { ClientConsultation } from "@/types/consultation";
import type { ConsultationChannel, LawyerPublicService } from "@/types/lawyer";
import type { VoucherOption } from "@/types/voucher";

import { BookingVoucherPicker } from "./booking-voucher-picker";

export interface BookingDraft {
  lawyerName: string;
  service: LawyerPublicService;
  // What the client picked: chat only, or chat plus a call (§3.1).
  channel: ConsultationChannel;
  // null for an instant request: it starts when the lawyer accepts.
  startAt: Date | null;
  problemDescription: string;
  // How long the lawyer has to accept an instant request.
  instantMinutes?: number | null;
}

type WalletState = { status: "loading" } | { status: "error" } | { status: "ready"; balance: number };

// The last step of a booking: shows what will be paid against the wallet
// balance, then sends it. A scheduled booking (POST /consultations) is
// confirmed here; an instant request (POST /consultations/instant) goes
// straight to its page, which waits for the lawyer's answer. Mount with a
// fresh key per draft so every booking starts clean.
export function BookingConfirmDialog({
  draft,
  onClose,
}: {
  // null = closed.
  draft: BookingDraft | null;
  // `booked` tells the panel whether to clear the form; on any close it
  // reloads the open times, since a refused time may have just been taken.
  onClose: (booked: boolean) => void;
}) {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const [wallet, setWallet] = useState<WalletState>({ status: "loading" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<ClientConsultation | null>(null);
  // The voucher to hire with (V3); the picker suggests the best one.
  const [voucher, setVoucher] = useState<VoucherOption | null>(null);

  useEffect(() => {
    if (!draft) return;
    let ignore = false;
    getMyWallet()
      .then((summary) => !ignore && setWallet({ status: "ready", balance: summary.balance }))
      .catch(() => !ignore && setWallet({ status: "error" }));
    return () => {
      ignore = true;
    };
  }, [draft]);

  if (!draft) return null;
  const { service, startAt } = draft;
  const isInstant = startAt === null;
  // What leaves the wallet: the price less the voucher's discount (a
  // preview; booking works the discount out again).
  const discount = voucher?.discountAmount ?? 0;
  const toPay = service.price - discount;
  const shortfall =
    wallet.status === "ready" ? Math.max(0, toPay - wallet.balance) : 0;
  const dateFormat = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  const handleConfirm = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      if (isInstant) {
        const requested = await createInstantConsultation({
          serviceId: service.id,
          problemDescription: draft.problemDescription,
          userVoucherId: voucher?.id,
        });
        router.push(`/consultations/${requested.slug}`);
        return;
      }
      const consultation = await createConsultation({
        serviceId: service.id,
        startAt: startAt.toISOString(),
        problemDescription: draft.problemDescription,
        userVoucherId: voucher?.id,
      });
      setBooked(consultation);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("booking.error"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSubmitting && onClose(booked !== null)}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        {booked ? (
          <>
            <DialogHeader>
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <CircleCheck className="size-6" />
              </span>
              <DialogTitle className="text-center">{t("booking.successTitle")}</DialogTitle>
              <DialogDescription className="text-center">
                {interpolate(t("booking.successBody"), {
                  lawyerName: booked.lawyer.name,
                  respondBy: formatDateTime(booked.respondBy, locale),
                  amount: formatVnd(booked.paidAmount, locale),
                })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Link
                href={`/consultations/${booked.slug}`}
                className={buttonVariants({ variant: "outline" })}
              >
                <CalendarDays />
                {t("booking.viewConsultation")}
              </Link>
              <Button onClick={() => onClose(true)}>{t("booking.close")}</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>
                {t(isInstant ? "booking.confirmInstantTitle" : "booking.confirmTitle")}
              </DialogTitle>
              <DialogDescription>{t("booking.confirmDescription")}</DialogDescription>
            </DialogHeader>

            <dl className="space-y-2 rounded-xl bg-muted/60 p-4 text-sm">
              <Row label={t("booking.lawyer")} value={draft.lawyerName} />
              <Row label={t("lawyerPage.summaryService")} value={service.name} />
              <Row
                label={t("lawyerPage.summaryTime")}
                value={
                  startAt
                    ? `${formatTime(startAt, locale)} – ${formatTime(
                        new Date(startAt.getTime() + service.durationMinutes * 60_000),
                        locale,
                      )}, ${dateFormat.format(startAt)}`
                    : t("lawyerPage.summaryTimeNow")
                }
              />
              <Row
                label={t("lawyerPage.summaryChannel")}
                value={`${t(
                draft.channel === "call"
                  ? "lawyerPage.channelChatAndCall"
                  : "lawyerPage.channel.chat",
              )} · ${interpolate(
                  t("lawyerPage.minutes"),
                  { n: service.durationMinutes },
                )}`}
              />
              {discount > 0 && voucher && (
                <>
                  <Row label={t("consultationVoucher.price")} value={formatVnd(service.price, locale)} />
                  <div className="flex justify-between gap-4">
                    <dt className="shrink-0 text-muted-foreground">
                      {interpolate(t("bookingVoucher.discount"), { name: voucher.code ?? voucher.name })}
                    </dt>
                    <dd
                      className="text-right font-medium text-emerald-700 dark:text-emerald-400"
                      data-testid="booking-discount"
                    >
                      −{formatVnd(discount, locale)}
                    </dd>
                  </div>
                </>
              )}
              <div className="flex items-center justify-between border-t border-border pt-2">
                <dt className="font-medium">
                  {t(discount > 0 ? "bookingVoucher.toPay" : "lawyerPage.summaryTotal")}
                </dt>
                <dd className="text-lg font-bold text-primary" data-testid="booking-total">
                  {formatVnd(toPay, locale)}
                </dd>
              </div>
            </dl>

            <BookingVoucherPicker
              serviceId={service.id}
              mode={isInstant ? "instant" : "scheduled"}
              selected={voucher}
              onChange={(picked) => {
                setVoucher(picked);
                setError(null);
              }}
              disabled={isSubmitting}
            />

            <div className="grid grid-cols-2 gap-3 rounded-xl border p-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">{t("booking.balance")}</p>
                <p className="font-semibold tabular-nums" data-testid="booking-balance">
                  {wallet.status === "ready" ? formatVnd(wallet.balance, locale) : "…"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("booking.balanceAfter")}</p>
                <p
                  className={cn(
                    "font-semibold tabular-nums",
                    shortfall > 0 && "text-destructive",
                  )}
                >
                  {wallet.status === "ready" && shortfall === 0
                    ? formatVnd(wallet.balance - toPay, locale)
                    : "—"}
                </p>
              </div>
            </div>

            {wallet.status === "error" && (
              <ErrorMessage>{t("booking.walletError")}</ErrorMessage>
            )}
            {shortfall > 0 && (
              <ErrorMessage>
                {interpolate(t("booking.insufficient"), { amount: formatVnd(shortfall, locale) })}{" "}
                <Link href="/wallet" className="font-medium underline">
                  {t("booking.goToWallet")}
                </Link>
              </ErrorMessage>
            )}
            {error && <ErrorMessage>{error}</ErrorMessage>}
            {shortfall === 0 && !error && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {isInstant
                  ? interpolate(t("booking.instantHoldNotice"), { minutes: draft.instantMinutes ?? 2 })
                  : t("booking.holdNotice")}
              </p>
            )}

            <DialogFooter>
              <Button variant="outline" disabled={isSubmitting} onClick={() => onClose(false)}>
                {t("booking.back")}
              </Button>
              <Button
                disabled={isSubmitting || wallet.status !== "ready" || shortfall > 0}
                onClick={handleConfirm}
              >
                {isSubmitting ? (
                  <Loader2 className="animate-spin" />
                ) : isInstant ? (
                  <Zap />
                ) : (
                  <CalendarCheck />
                )}
                {isSubmitting
                  ? t("booking.submitting")
                  : t(isInstant ? "booking.confirmInstant" : "booking.confirm")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function ErrorMessage({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
