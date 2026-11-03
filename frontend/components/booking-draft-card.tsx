"use client";

import { ArrowRight, CalendarCheck, Clock, Zap } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { bookingPrefillHref } from "@/lib/booking-prefill";
import { formatTime, formatVnd } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import type { ChatBookingDraft } from "@/types/chat";

// The booking the AI assistant filled in from the conversation (step 9c).
// The button opens the lawyer's booking panel with these choices already
// made; nothing is booked or charged until the user confirms there.
export function BookingDraftCard({ draft }: { draft: ChatBookingDraft }) {
  const { t, locale } = useTranslation();
  const dateFormat = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
  const start = draft.startAt ? new Date(draft.startAt) : null;
  // What the service allows, not what was chosen — the client picks chat
  // or chat + call in the booking panel (§3.1).
  const channel = t(draft.allowsCall ? "lawyerPage.channelChatAndCall" : "lawyerPage.channelChatOnly");

  return (
    <section
      data-testid="booking-draft"
      className="mt-3 rounded-2xl border border-primary/30 bg-primary/5 p-3 sm:p-4"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <CalendarCheck className="size-4 shrink-0 text-primary" />
        {t("aiSuggest.draftTitle")}
      </h3>

      <dl className="mt-3 space-y-1.5 rounded-xl border border-border bg-card p-3 text-sm">
        <div className="font-semibold">
          {t("home.lawyerPrefix")} {draft.lawyerName}
        </div>
        <div className="text-muted-foreground">
          {draft.serviceName} · {channel} ·{" "}
          {interpolate(t("lawyerPage.minutes"), { n: draft.durationMinutes })}
        </div>
        <div className="flex items-center gap-1.5 font-medium">
          {start ? (
            <>
              <Clock className="size-4 shrink-0 text-primary" />
              {formatTime(start, locale)} –{" "}
              {formatTime(new Date(start.getTime() + draft.durationMinutes * 60_000), locale)},{" "}
              {dateFormat.format(start)}
            </>
          ) : (
            <>
              <Zap className="size-4 shrink-0 text-primary" />
              {t("lawyerPage.modeInstant")} · {t("lawyerPage.summaryTimeNow")}
            </>
          )}
        </div>
        <div className="text-base font-bold text-primary">{formatVnd(draft.price, locale)}</div>
        <p className="line-clamp-3 border-t border-border pt-2 text-muted-foreground italic">
          “{draft.problemDescription}”
        </p>
      </dl>

      <Link
        href={bookingPrefillHref(draft)}
        className={cn(buttonVariants(), "mt-3 w-full sm:w-auto")}
      >
        {t("aiSuggest.draftOpen")}
        <ArrowRight />
      </Link>
      <p className="mt-2 text-xs text-muted-foreground">{t("aiSuggest.draftNote")}</p>
    </section>
  );
}
