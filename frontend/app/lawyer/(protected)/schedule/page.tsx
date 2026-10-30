"use client";

import { AlertCircle, CalendarPlus, CheckCircle2, Info, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ConsultationStatusBadge } from "@/components/consultation/consultation-status-badge";
import { ReasonDialog } from "@/components/consultation/reason-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatTime, splitDayLabel } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import {
  buildWindows,
  dayKey,
  formatMinutes,
  groupByDay,
  horizonDays,
  timeOptions,
} from "@/lib/lawyer-schedule";
import { cn } from "@/lib/utils";
import * as lawyerService from "@/services/lawyer.service";
import type { MyAvailabilityResponse, MyAvailabilityWindow, TimeRange } from "@/types/lawyer";

const DEFAULT_START = 8 * 60;
const DEFAULT_END = 12 * 60;

// The lawyer's open hours for scheduled consultations: pick days, pick a
// time range, open it on every picked day at once. Users book start times
// inside these windows (phase2-data-model.md §3.1).
export default function LawyerSchedulePage() {
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("lawyerSchedule.title")} · LegalMateVN`);

  const [data, setData] = useState<MyAvailabilityResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pickedDays, setPickedDays] = useState<string[]>([]);
  const [start, setStart] = useState(DEFAULT_START);
  const [end, setEnd] = useState(DEFAULT_END);
  const [isAdding, setIsAdding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [addedCount, setAddedCount] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  // A window with bookings inside, waiting for the lawyer to confirm
  // taking them back.
  const [closing, setClosing] = useState<MyAvailabilityWindow | null>(null);
  const [withdrawnCount, setWithdrawnCount] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await lawyerService.getMyAvailability());
      setLoadError(null);
    } catch (err: unknown) {
      setLoadError(getApiErrorMessage(err) || t("lawyerSchedule.loadError"));
    }
    // t only changes with the locale; reloading then isn't needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  if (loadError && !data) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
        <AlertCircle className="size-5" /> {loadError}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-primary" />
        {t("lawyerSchedule.loading")}
      </div>
    );
  }

  const { slotStepMinutes, scheduleHorizonDays } = data.rules;
  const days = horizonDays(scheduleHorizonDays);
  const windowsByDay = groupByDay(data.windows);
  const options = timeOptions(slotStepMinutes);
  const todayKey = dayKey(new Date());
  const dayFormat = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
  const longDayFormat = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  });

  const toggleDay = (key: string) => {
    setAddedCount(null);
    setPickedDays((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  };

  const pickWeekdays = () => {
    setAddedCount(null);
    setPickedDays(
      days
        .filter(({ date }) => date.getDay() >= 1 && date.getDay() <= 5)
        .map(({ key }) => key),
    );
  };

  const handleAdd = async () => {
    if (pickedDays.length === 0) {
      setFormError(t("lawyerSchedule.noDaysError"));
      return;
    }
    if (end <= start) {
      setFormError(t("lawyerSchedule.rangeError"));
      return;
    }
    setIsAdding(true);
    setFormError(null);
    setAddedCount(null);
    try {
      setData(await lawyerService.addAvailabilities(buildWindows(pickedDays, start, end)));
      setAddedCount(pickedDays.length);
      setPickedDays([]);
    } catch (err: unknown) {
      setFormError(getApiErrorMessage(err) || t("lawyerSchedule.saveError"));
    } finally {
      setIsAdding(false);
    }
  };

  const handleDelete = async (window: MyAvailabilityWindow) => {
    setListError(null);
    setWithdrawnCount(null);
    if (window.booked.length > 0) {
      setClosing(window);
      return;
    }
    setDeletingId(window.id);
    try {
      setData(await lawyerService.deleteAvailability(window.id));
    } catch (err: unknown) {
      setListError(getApiErrorMessage(err) || t("lawyerSchedule.deleteError"));
    } finally {
      setDeletingId(null);
    }
  };

  // Errors stay in the dialog (ReasonDialog shows them); it closes only on
  // success.
  const handleForceDelete = async (reason: string) => {
    if (!closing) return;
    setData(await lawyerService.forceDeleteAvailability(closing.id, reason));
    setWithdrawnCount(closing.booked.length);
    setClosing(null);
  };

  const rangeLabel = (range: TimeRange) =>
    `${formatTime(new Date(range.startAt), locale)} – ${formatTime(new Date(range.endAt), locale)}`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("lawyerSchedule.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("lawyerSchedule.subtitle")}</p>
      </div>

      {!data.isListed && (
        <p className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2.5 text-sm text-amber-700 dark:text-amber-300">
          <Info className="mt-0.5 size-4 shrink-0" />
          {t("lawyerSchedule.notListed")}
        </p>
      )}

      <section className="rounded-lg border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-semibold">{t("lawyerSchedule.addTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {interpolate(t("lawyerSchedule.rulesNote"), {
            step: slotStepMinutes,
            days: scheduleHorizonDays,
          })}
        </p>

        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">{t("lawyerSchedule.pickDays")}</p>
            <div className="flex gap-1">
              <Button type="button" variant="ghost" size="sm" onClick={pickWeekdays}>
                {t("lawyerSchedule.weekdays")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setPickedDays([])}
                disabled={pickedDays.length === 0}
              >
                {t("lawyerSchedule.clearDays")}
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {days.map(({ key, date }) => {
              const [weekday, dateLabel] = splitDayLabel(dayFormat.format(date));
              const selected = pickedDays.includes(key);
              const hasWindows = windowsByDay.has(key);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected}
                  aria-label={longDayFormat.format(date)}
                  onClick={() => toggleDay(key)}
                  className={cn(
                    "relative flex flex-col items-center rounded-xl border py-2 text-xs transition-colors",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  <span
                    className={cn(
                      key !== todayKey && "capitalize",
                      !selected && "text-muted-foreground",
                    )}
                  >
                    {key === todayKey ? t("lawyerSchedule.today") : weekday}
                  </span>
                  <span className="mt-0.5 text-sm font-semibold">{dateLabel}</span>
                  {hasWindows && (
                    <span
                      className={cn(
                        "absolute top-1.5 right-1.5 size-1.5 rounded-full",
                        selected ? "bg-primary-foreground" : "bg-emerald-500",
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t("lawyerSchedule.pickDaysHint")}</p>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <TimeSelect
            id="schedule-start"
            label={t("lawyerSchedule.fromLabel")}
            value={start}
            options={options.slice(0, -1)}
            onChange={(value) => {
              setStart(value);
              if (end <= value) setEnd(Math.min(value + 4 * 60, 1440));
            }}
          />
          <TimeSelect
            id="schedule-end"
            label={t("lawyerSchedule.toLabel")}
            value={end}
            options={options.filter((value) => value > start)}
            onChange={setEnd}
          />
          <Button onClick={handleAdd} disabled={isAdding} className="h-9">
            {isAdding ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CalendarPlus className="size-4" />
            )}
            {pickedDays.length > 1
              ? interpolate(t("lawyerSchedule.addButtonMany"), { count: pickedDays.length })
              : t("lawyerSchedule.addButton")}
          </Button>
        </div>

        {formError && (
          <p role="alert" className="mt-3 flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            {formError}
          </p>
        )}
        {addedCount !== null && (
          <p className="mt-3 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="size-4 shrink-0" />
            {interpolate(t("lawyerSchedule.added"), { count: addedCount })}
          </p>
        )}
      </section>

      <section className="rounded-lg border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-semibold">{t("lawyerSchedule.upcomingTitle")}</h2>
        {listError && (
          <p role="alert" className="mt-3 flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            {listError}
          </p>
        )}
        {withdrawnCount !== null && (
          <p className="mt-3 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="size-4 shrink-0" />
            {interpolate(t("lawyerSchedule.forceDone"), { count: withdrawnCount })}
          </p>
        )}
        {data.windows.length === 0 && (
          <p className="mt-3 rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
            {interpolate(t("lawyerSchedule.empty"), { days: scheduleHorizonDays })}
          </p>
        )}
        {data.windows.length > 0 && (
          <ul className="mt-3 divide-y rounded-lg border">
            {days.map(({ key, date }) => {
              const windows = windowsByDay.get(key) ?? [];
              return (
                <li
                  key={key}
                  data-testid={`schedule-day-${key}`}
                  className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center"
                >
                  <span
                    className={cn(
                      "w-36 shrink-0 text-sm font-medium capitalize",
                      windows.length === 0 && "text-muted-foreground",
                    )}
                  >
                    {longDayFormat.format(date)}
                  </span>
                  {windows.length === 0 ? (
                    <span className="text-sm text-muted-foreground">
                      {t("lawyerSchedule.dayEmpty")}
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {windows.map((window) => {
                        const label = rangeLabel(window);
                        const isBooked = window.booked.length > 0;
                        return (
                          <span
                            key={window.id}
                            data-testid="schedule-window"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-background pr-1 pl-2.5 text-sm tabular-nums"
                          >
                            {label}
                            {isBooked && (
                              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">
                                {interpolate(t("lawyerSchedule.booked"), {
                                  count: window.booked.length,
                                })}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDelete(window)}
                              disabled={deletingId !== null}
                              title={
                                isBooked
                                  ? t("lawyerSchedule.deleteBookedTitle")
                                  : t("lawyerSchedule.deleteTitle")
                              }
                              aria-label={`${t("lawyerSchedule.deleteTitle")} ${label}`}
                              className="rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-40"
                            >
                              {deletingId === window.id ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <X className="size-3.5" />
                              )}
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {closing && (
        <ForceDeleteDialog
          window={closing}
          label={`${longDayFormat.format(new Date(closing.startAt))}, ${rangeLabel(closing)}`}
          rangeLabel={rangeLabel}
          onConfirm={handleForceDelete}
          onClose={() => setClosing(null)}
        />
      )}
    </div>
  );
}

// Removing a window that has bookings: lists them, says what happens to
// each (requests rejected, accepted bookings cancelled, clients refunded
// in full), and asks for the reason the clients will read. Refused while
// one can't be taken back any more — the backend checks again.
function ForceDeleteDialog({
  window,
  label,
  rangeLabel,
  onConfirm,
  onClose,
}: {
  window: MyAvailabilityWindow;
  label: string;
  rangeLabel: (range: TimeRange) => string;
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const isLocked = window.booked.some((booking) => !booking.withdrawable);
  return (
    <ReasonDialog
      title={t("lawyerSchedule.forceTitle")}
      description={interpolate(t("lawyerSchedule.forceDescription"), {
        label,
        count: window.booked.length,
      })}
      confirmLabel={interpolate(t("lawyerSchedule.forceConfirm"), {
        count: window.booked.length,
      })}
      required
      reasonLabel={t("lawyerSchedule.forceReasonLabel")}
      confirmDisabled={isLocked}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <ul className="divide-y rounded-lg border" data-testid="force-delete-bookings">
        {window.booked.map((booking) => (
          <li key={booking.slug} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
            <Link
              href={`/lawyer/consultations/${booking.slug}`}
              className="font-medium tabular-nums hover:text-primary hover:underline"
            >
              {rangeLabel(booking)}
            </Link>
            <ConsultationStatusBadge status={booking.status} />
            {!booking.withdrawable && (
              <span className="text-xs text-destructive">{t("lawyerSchedule.forceItemLocked")}</span>
            )}
          </li>
        ))}
      </ul>
      {isLocked && (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2.5 text-sm text-amber-700 dark:text-amber-300">
          <Info className="mt-0.5 size-4 shrink-0" />
          {t("lawyerSchedule.forceLocked")}
        </p>
      )}
    </ReasonDialog>
  );
}

function TimeSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  options: number[];
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={String(value)} onValueChange={(next) => onChange(Number(next))}>
        <SelectTrigger id={id} className="h-9 w-28 tabular-nums">
          <SelectValue>{formatMinutes(value)}</SelectValue>
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {options.map((option) => (
            <SelectItem key={option} value={String(option)} className="tabular-nums">
              {formatMinutes(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
