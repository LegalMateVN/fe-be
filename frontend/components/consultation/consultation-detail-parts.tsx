"use client";

import { ArrowLeft, CircleAlert, CircleCheck, Clock, Info } from "lucide-react";
import Link from "next/link";

import { CHANNEL_ICONS } from "@/components/lawyer-page/lawyer-page-details";
import { useTranslation } from "@/hooks/use-translation";
import { formatConsultationTime } from "@/lib/consultation";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import type { ConsultationChannel } from "@/types/lawyer";

// Pieces shared by the client's and the lawyer's consultation pages.

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" />
      {label}
    </Link>
  );
}

export type NoticeTone = "waiting" | "success" | "info" | "muted" | "warning";

// What the status means for the reader and what happens next.
export function StatusNotice({ tone, children }: { tone: NoticeTone; children: React.ReactNode }) {
  const Icon =
    tone === "success" ? CircleCheck : tone === "waiting" ? Clock : tone === "info" ? Info : CircleAlert;
  return (
    <div
      data-testid="consultation-notice"
      className={cn(
        "flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm",
        tone === "waiting" && "bg-amber-500/10 text-amber-800 dark:text-amber-200",
        tone === "success" && "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200",
        tone === "info" && "bg-sky-500/10 text-sky-800 dark:text-sky-200",
        tone === "warning" && "bg-destructive/10 text-destructive",
        tone === "muted" && "bg-muted text-muted-foreground",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="space-y-1">{children}</div>
    </div>
  );
}

export function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="font-medium sm:text-right">{children}</dd>
    </div>
  );
}

// Time and channel rows, the same on both sides.
export function ScheduleRows({
  startAt,
  endAt,
  channel,
}: {
  startAt: string;
  endAt: string;
  channel: ConsultationChannel;
}) {
  const { t, locale } = useTranslation();
  const ChannelIcon = CHANNEL_ICONS[channel];
  const minutes = Math.round((new Date(endAt).getTime() - new Date(startAt).getTime()) / 60_000);
  return (
    <>
      <InfoRow label={t("lawyerPage.summaryTime")}>
        {formatConsultationTime(startAt, endAt, locale)}
      </InfoRow>
      <InfoRow label={t("lawyerPage.summaryChannel")}>
        <span className="inline-flex items-center gap-1.5">
          <ChannelIcon className="size-4 text-primary" />
          {t(`lawyerPage.channel.${channel}`)} · {interpolate(t("lawyerPage.minutes"), { n: minutes })}
        </span>
      </InfoRow>
    </>
  );
}

export function ProblemSection({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm">
      <h2 className="text-lg font-semibold">{t("consultation.problemTitle")}</h2>
      <p className="mt-2 text-sm whitespace-pre-line text-muted-foreground">{text}</p>
    </section>
  );
}
