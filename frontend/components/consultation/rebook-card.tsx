"use client";

import { CalendarPlus } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { rebookHref } from "@/lib/booking-prefill";
import type { ConsultationRebook } from "@/types/consultation";
import type { ConsultationChannel } from "@/types/lawyer";

// A consultation that is over keeps its room for reading back, but nobody can
// write in it any more (§3.2). A client who still wants to talk to the same
// lawyer books again from here: the link reopens that lawyer's booking panel
// with the package and the channel they had, so only a new time is left to
// pick. Nothing is booked from this card — the panel re-reads the live
// packages and free times, and POST /consultations checks all of it again,
// including a time that would clash with either side's other bookings.
export function RebookCard({
  lawyerSlug,
  rebook,
  channel,
}: {
  lawyerSlug: string;
  // Which package and which half of the panel to open on, from the backend.
  rebook: ConsultationRebook;
  // The finished consultation's channel, carried over as the client's wish.
  channel: ConsultationChannel;
}) {
  const { t } = useTranslation();
  const blocked = rebook.blockedReason !== null;

  return (
    <section
      className="flex flex-col gap-3 rounded-lg border bg-card p-5 shadow-sm sm:flex-row sm:items-center"
      data-testid="rebook-card"
    >
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-medium">
          <CalendarPlus className="size-5 shrink-0 text-primary" />
          {t("consultations.rebookTitle")}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {blocked
            ? t(
                rebook.blockedReason === "no_service"
                  ? "consultations.rebookNoService"
                  : "consultations.rebookUnavailable",
              )
            : t("consultations.rebookHint")}
        </p>
      </div>
      {!blocked && (
        <Link
          href={rebookHref({
            lawyerSlug,
            serviceId: rebook.serviceId,
            mode: rebook.mode,
            channel,
          })}
          className={buttonVariants({ size: "sm", className: "w-full sm:w-auto" })}
          data-testid="rebook-open"
        >
          <CalendarPlus />
          {t("consultations.rebookCta")}
        </Link>
      )}
    </section>
  );
}
