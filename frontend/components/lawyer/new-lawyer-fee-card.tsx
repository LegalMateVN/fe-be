"use client";

import { BadgePercent } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useTranslation } from "@/hooks/use-translation";
import { interpolate } from "@/lib/i18n/translations";
import { countdownTo, formatFeeEnd } from "@/lib/new-lawyer-fee";
import { getMyFee } from "@/services/lawyer.service";
import type { MyLawyerFee } from "@/types/lawyer";

// The new-lawyer fee while it runs (accountant-voucher.md § B8 L1): on
// every page of the portal, with a countdown, so the lawyer knows the
// lower fee and when it stops. Gone at the end, and never shown to a
// lawyer without one. Under it, each fee programme the lawyer is in that
// lowers their fee now (L2), with its limit.
export function NewLawyerFeeCard() {
  const { t, locale } = useTranslation();
  const [myFee, setMyFee] = useState<MyLawyerFee | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const fee = myFee?.newLawyerFee ?? null;

  useEffect(() => {
    let cancelled = false;
    getMyFee()
      .then((data) => {
        if (!cancelled) setMyFee(data);
      })
      // Only a hint: the services page and the terms say the same.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!fee) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [fee]);

  const programmes = (myFee?.feePromotions ?? []).filter(
    (offer) => new Date(offer.endsAt).getTime() > now,
  );
  const programmeCards = programmes.map((offer) => (
    <div
      key={offer.id}
      data-testid="fee-promotion-card"
      className="mb-5 flex items-start gap-3 rounded-lg border border-sky-500/30 bg-sky-500/10 p-4 text-sm"
    >
      <BadgePercent className="mt-0.5 size-5 shrink-0 text-sky-600 dark:text-sky-400" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-sky-900 dark:text-sky-100">
          {interpolate(t("feePromotion.cardTitle"), {
            name: offer.name,
            percent: offer.percent,
          })}
        </p>
        <p className="mt-0.5 text-sky-900/90 dark:text-sky-100/90">
          {interpolate(t("feePromotion.cardBody"), {
            percent: offer.percent,
            standard: myFee!.platformFeePercent,
            endsAt: formatFeeEnd(offer.endsAt, locale),
          })}
          {offer.maxConsultations !== null &&
            ` ${interpolate(t("feePromotion.cardLimit"), {
              max: offer.maxConsultations,
              remaining: offer.remaining ?? 0,
            })}`}
        </p>
      </div>
      <Link
        href="/lawyer/services"
        className="shrink-0 text-xs font-medium text-sky-700 underline underline-offset-2 dark:text-sky-300"
      >
        {t("newLawyerFee.seeServices")}
      </Link>
    </div>
  ));

  const left = fee ? countdownTo(fee.endsAt, now) : null;
  if (!fee || !left) return <>{programmeCards}</>;

  const clock = [left.hours, left.minutes, left.seconds]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

  return (
    <>
      <div
        data-testid="new-lawyer-fee-card"
        className="mb-5 flex flex-col gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm sm:flex-row sm:items-center"
      >
        <BadgePercent className="size-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-emerald-800 dark:text-emerald-200">
            {interpolate(t("newLawyerFee.cardTitle"), { percent: fee.percent })}
          </p>
          <p className="mt-0.5 text-emerald-800/90 dark:text-emerald-200/90">
            {interpolate(t("newLawyerFee.cardBody"), {
              percent: fee.percent,
              standard: fee.standardPercent,
              endsAt: formatFeeEnd(fee.endsAt, locale),
            })}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
          <p
            data-testid="new-lawyer-fee-countdown"
            className="text-lg font-semibold whitespace-nowrap tabular-nums text-emerald-700 dark:text-emerald-300"
            aria-label={t("newLawyerFee.timeLeft")}
          >
            {left.days > 0 &&
              `${interpolate(t("newLawyerFee.days"), { n: left.days })} `}
            {clock}
          </p>
          <Link
            href="/lawyer/services"
            className="text-xs font-medium text-emerald-700 underline underline-offset-2 dark:text-emerald-300"
          >
            {t("newLawyerFee.seeServices")}
          </Link>
        </div>
      </div>
      {programmeCards}
    </>
  );
}
