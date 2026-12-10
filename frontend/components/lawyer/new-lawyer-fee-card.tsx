"use client";

import { BadgePercent } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useTranslation } from "@/hooks/use-translation";
import { interpolate } from "@/lib/i18n/translations";
import { countdownTo, formatFeeEnd } from "@/lib/new-lawyer-fee";
import { getMyFee } from "@/services/lawyer.service";
import type { NewLawyerFee } from "@/types/lawyer";

// The new-lawyer fee while it runs (accountant-voucher.md § B8 L1): on
// every page of the portal, with a countdown, so the lawyer knows the
// lower fee and when it stops. Gone at the end, and never shown to a
// lawyer without one.
export function NewLawyerFeeCard() {
  const { t, locale } = useTranslation();
  const [fee, setFee] = useState<NewLawyerFee | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    getMyFee()
      .then((data) => {
        if (!cancelled) setFee(data.newLawyerFee);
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

  if (!fee) return null;
  const left = countdownTo(fee.endsAt, now);
  if (!left) return null;

  const clock = [left.hours, left.minutes, left.seconds]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

  return (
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
  );
}
