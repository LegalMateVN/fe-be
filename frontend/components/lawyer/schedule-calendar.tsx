"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { useTranslation } from "@/hooks/use-translation";
import { dayKey, type ScheduleDay } from "@/lib/lawyer-schedule";
import { cn } from "@/lib/utils";

const monthStart = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);

// The lawyer's day picker on /lawyer/schedule as a real month calendar: a
// month at a time (only the months the horizon reaches), every day shown,
// the horizon's days bright and pickable, the others greyed out; picked
// days filled, today marked, a dot on days that already have hours, and a
// legend. Each day keeps its long label ("Thứ Hai, 16/11") as its name.
export function ScheduleCalendar({
  days,
  picked,
  withHours,
  onToggle,
}: {
  // The pickable days, today first.
  days: ScheduleDay[];
  picked: string[];
  withHours: Set<string>;
  onToggle: (key: string) => void;
}) {
  const { t, locale } = useTranslation();
  const first = monthStart(days[0]?.date ?? new Date());
  const last = monthStart(days.at(-1)?.date ?? new Date());
  const [month, setMonth] = useState(first);

  const intlLocale = locale === "en" ? "en-US" : "vi-VN";
  const title = new Intl.DateTimeFormat(intlLocale, { month: "long", year: "numeric" }).format(
    month,
  );
  const longDay = new Intl.DateTimeFormat(intlLocale, {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  });
  const pickable = new Set(days.map(({ key }) => key));
  const today = dayKey(new Date());
  // Monday first: blanks before the 1st, then every day of the month.
  const leading = (month.getDay() + 6) % 7;
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const move = (by: number) =>
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + by, 1));
  const canBack = month > first;
  const canForward = month < last;

  return (
    <div data-testid="schedule-calendar" className="max-w-lg">
      <div className="flex items-center gap-2">
        <MonthButton
          label={t("lawyerSchedule.prevMonth")}
          disabled={!canBack}
          onClick={() => move(-1)}
        >
          <ChevronLeft className="size-5" />
        </MonthButton>
        <p className="flex-1 text-center text-base font-semibold text-primary first-letter:uppercase">
          {title}
        </p>
        <MonthButton
          label={t("lawyerSchedule.nextMonth")}
          disabled={!canForward}
          onClick={() => move(1)}
        >
          <ChevronRight className="size-5" />
        </MonthButton>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1.5 text-center text-xs font-medium">
        {t("lawyerSchedule.weekHeader")
          .split(",")
          .map((label, index) => (
            <span
              key={label}
              className={index === 6 ? "text-primary" : "text-muted-foreground"}
            >
              {label}
            </span>
          ))}
      </div>

      <div className="mt-1.5 grid grid-cols-7 gap-1.5">
        {Array.from({ length: leading }, (_, index) => (
          <span key={`blank-${index}`} />
        ))}
        {Array.from({ length }, (_, index) => {
          const date = new Date(month.getFullYear(), month.getMonth(), index + 1);
          const key = dayKey(date);
          const open = pickable.has(key);
          const selected = picked.includes(key);
          const isToday = key === today;
          return (
            <button
              key={key}
              type="button"
              disabled={!open}
              aria-pressed={selected}
              aria-label={longDay.format(date)}
              onClick={() => onToggle(key)}
              className={cn(
                "relative flex aspect-square flex-col items-center justify-center rounded-lg border text-sm transition-colors",
                selected
                  ? "border-primary bg-primary font-semibold text-primary-foreground"
                  : open
                    ? cn(
                        "bg-card font-semibold hover:border-primary hover:bg-primary/5",
                        isToday ? "border-primary" : "border-foreground/30",
                      )
                    : "cursor-not-allowed border-transparent bg-muted text-muted-foreground/60",
              )}
            >
              {index + 1}
              {isToday && (
                <span
                  className={cn(
                    "text-[9px] leading-none font-medium whitespace-nowrap",
                    selected ? "text-primary-foreground" : "text-primary",
                  )}
                >
                  {t("lawyerSchedule.today")}
                </span>
              )}
              {withHours.has(key) && (
                <span
                  className={cn(
                    "absolute top-1 right-1 size-1.5 rounded-full",
                    selected ? "bg-primary-foreground" : "bg-emerald-500",
                  )}
                />
              )}
            </button>
          );
        })}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <Legend swatch="border-foreground/30 bg-card">{t("lawyerSchedule.legendOpen")}</Legend>
        <Legend swatch="border-primary bg-primary">{t("lawyerSchedule.legendPicked")}</Legend>
        <Legend swatch="border-transparent bg-muted">{t("lawyerSchedule.legendClosed")}</Legend>
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-emerald-500" />
          {t("lawyerSchedule.legendHasHours")}
        </li>
      </ul>
    </div>
  );
}

function MonthButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground"
    >
      {children}
    </button>
  );
}

function Legend({ swatch, children }: { swatch: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={cn("size-3.5 rounded border", swatch)} />
      {children}
    </li>
  );
}
