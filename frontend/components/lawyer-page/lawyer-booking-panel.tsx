"use client";

import {
  CalendarCheck,
  CalendarDays,
  CircleAlert,
  Clock,
  Info,
  MessageSquareText,
  Phone,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { BookingConfirmDialog, type BookingDraft } from "@/components/lawyer-page/booking-confirm-dialog";
import { ServiceChannels } from "@/components/lawyer-page/lawyer-page-details";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import type { BookingPrefill } from "@/lib/booking-prefill";
import { buildBookingDays, dayKey, formatTime, formatVnd, splitDayLabel } from "@/lib/booking-slots";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import { getLawyerAvailability } from "@/services/lawyer-directory.service";
import { useAuthStore } from "@/store/auth-store";
import type {
  ConsultationChannel,
  LawyerAvailability,
  LawyerPublicProfile,
  LawyerPublicService,
} from "@/types/lawyer";

export type BookingMode = "scheduled" | "instant";

type AvailabilityState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: LawyerAvailability };

export function servicesForMode(
  services: LawyerPublicService[],
  mode: BookingMode,
): LawyerPublicService[] {
  return services.filter((service) =>
    mode === "instant" ? service.allowInstant : service.allowScheduled,
  );
}

// The right column of the profile page. It works through the real data
// (services, open windows minus booked time, the platform's rules); both a
// scheduled booking and an instant request (step 4c, while the lawyer is
// available now) are confirmed in BookingConfirmDialog. Mode and service are owned by the page, so "Chọn" in the
// services list can preselect them. In the lawyer's own preview everything
// but the submit works, on the preview's availability.
export function LawyerBookingPanel({
  lawyer,
  mode,
  serviceId,
  onModeChange,
  onServiceChange,
  preview = false,
  loadAvailability = getLawyerAvailability,
  prefill = null,
}: {
  lawyer: LawyerPublicProfile;
  mode: BookingMode;
  serviceId: number | null;
  onModeChange: (mode: BookingMode) => void;
  onServiceChange: (serviceId: number) => void;
  preview?: boolean;
  loadAvailability?: (slug: string) => Promise<LawyerAvailability>;
  // The AI assistant's choices (step 9c) — the starting time and problem;
  // mode and service come in through the page's own state.
  prefill?: BookingPrefill | null;
}) {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const user = useAuthStore((state) => state.user);

  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<{ key: string; state: AvailabilityState } | null>(null);
  const requestKey = `${lawyer.slug}#${reloadKey}`;
  const availability: AvailabilityState =
    result && result.key === requestKey ? result.state : { status: "loading" };

  useEffect(() => {
    let cancelled = false;
    loadAvailability(lawyer.slug)
      .then((data) => {
        if (!cancelled) setResult({ key: requestKey, state: { status: "ready", data } });
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, state: { status: "error" } });
      });
    return () => {
      cancelled = true;
    };
    // requestKey already covers the slug and reloadKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const options = servicesForMode(lawyer.services, mode);
  const service = options.find((item) => item.id === serviceId) ?? options[0] ?? null;

  const days =
    availability.status === "ready" && service
      ? buildBookingDays(availability.data, service.durationMinutes)
      : [];

  // Selections are kept as keys and resolved against the current data, so
  // switching service or reloading never leaves a stale (now taken) time.
  const prefillStart = prefill?.startAt ? new Date(prefill.startAt) : null;
  const [pickedDay, setPickedDay] = useState<string | null>(
    prefillStart ? dayKey(prefillStart) : null,
  );
  const [pickedSlot, setPickedSlot] = useState<string | null>(
    prefillStart?.toISOString() ?? null,
  );
  const [problem, setProblem] = useState(prefill?.problem ?? "");
  // What the client wants: writing only, or writing plus a call. Resolved
  // against the chosen service, so picking a chat-only service after
  // asking for a call never books a call (§3.1). A "book again" link
  // (rebookHref) arrives with the channel of the finished consultation.
  const [wantsCall, setWantsCall] = useState(prefill?.channel === "call");
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [draftKey, setDraftKey] = useState(0);
  const day =
    days.find((item) => item.key === pickedDay && item.slots.length > 0) ??
    days.find((item) => item.slots.length > 0) ??
    null;
  const slot = day?.slots.find((item) => item.toISOString() === pickedSlot) ?? null;
  // The AI's time was taken (or never fitted) while the user hasn't picked
  // another one yet — say so instead of silently showing another day.
  const isPrefillSlotGone =
    mode === "scheduled" &&
    prefillStart !== null &&
    availability.status === "ready" &&
    pickedSlot === prefillStart.toISOString() &&
    slot === null;

  const channel: ConsultationChannel =
    service?.allowsCall && wantsCall ? "call" : "chat";

  const minPrice = lawyer.services.length
    ? Math.min(...lawyer.services.map((item) => item.price))
    : null;
  const rules = availability.status === "ready" ? availability.data.rules : null;
  const instantMinutes = rules ? Math.ceil(rules.instantResponseSeconds / 60) : null;
  const isInstantReady = lawyer.availabilityStatus === "available_now";
  // Only clients book: a lawyer can't book themselves or a colleague.
  const isWrongRole = !preview && user !== null && user.role !== "user";

  const canSubmit =
    !preview &&
    lawyer.isAcceptingRequests &&
    !isWrongRole &&
    service !== null &&
    problem.trim().length > 0 &&
    (mode === "instant" ? isInstantReady : slot !== null);

  const handleSubmit = () => {
    if (!service || (mode === "scheduled" && !slot)) return;
    // Guests sign in first and come back to this panel.
    if (!user) {
      const back = `${window.location.pathname}#booking`;
      router.push(`/login?next=${encodeURIComponent(back)}`);
      return;
    }
    setDraftKey((key) => key + 1);
    setDraft({
      lawyerName: lawyer.name,
      service,
      channel,
      startAt: mode === "instant" ? null : slot,
      problemDescription: problem.trim(),
      instantMinutes,
    });
  };

  const handleDialogClose = (booked: boolean) => {
    setDraft(null);
    if (booked) {
      setPickedSlot(null);
      setProblem("");
    }
    // The booked (or just refused) time drops out of the open ones.
    setReloadKey((key) => key + 1);
  };

  const dateFormat = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="bg-red-600 px-5 py-4 text-white dark:bg-red-800">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <CalendarCheck className="size-5" />
          {t("lawyerPage.bookingTitle")}
        </h2>
        {minPrice !== null && (
          <p className="mt-0.5 text-sm text-white/85">
            {t("lawyerPage.priceFrom")}{" "}
            <span className="font-semibold text-white">{formatVnd(minPrice, locale)}</span>
          </p>
        )}
      </div>

      <div className="space-y-5 p-5">
        {!lawyer.isAcceptingRequests && (
          <Notice tone="warning">{t("lawyerPage.notAccepting")}</Notice>
        )}
        {prefill && !preview && (
          <Notice tone="muted">
            {t(
              prefill.origin === "rebook"
                ? "lawyerPage.rebookPrefilled"
                : "aiSuggest.prefilled",
            )}
          </Notice>
        )}

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {(["scheduled", "instant"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={mode === item}
              onClick={() => onModeChange(item)}
              className={cn(
                "flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors",
                mode === item
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item === "scheduled" ? <CalendarDays className="size-4" /> : <Zap className="size-4" />}
              {t(item === "scheduled" ? "lawyerPage.modeScheduled" : "lawyerPage.modeInstant")}
            </button>
          ))}
        </div>

        <Step number={1} title={t("lawyerPage.stepService")}>
          {options.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t(mode === "instant" ? "lawyerPage.noInstantServices" : "lawyerPage.noScheduledServices")}
            </p>
          ) : (
            <div className="space-y-2" role="radiogroup">
              {options.map((item) => {
                const selected = item.id === service?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onServiceChange(item.id)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                      selected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:border-primary/40",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-1 flex size-4 shrink-0 items-center justify-center rounded-full border",
                        selected ? "border-primary" : "border-muted-foreground/40",
                      )}
                    >
                      {selected && <span className="size-2 rounded-full bg-primary" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm leading-snug font-medium">{item.name}</span>
                      <span className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                        <ServiceChannels allowsCall={item.allowsCall} t={t} />
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" />
                          {interpolate(t("lawyerPage.minutes"), { n: item.durationMinutes })}
                        </span>
                      </span>
                    </span>
                    <span className="text-sm font-semibold whitespace-nowrap text-primary">
                      {formatVnd(item.price, locale)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {/* Only worth asking when the service offers both; a chat-only
              service has nothing to choose (§3.1). */}
          {service?.allowsCall && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2" role="radiogroup">
              {[false, true].map((call) => (
                <button
                  key={String(call)}
                  type="button"
                  role="radio"
                  aria-checked={wantsCall === call}
                  data-testid={call ? "booking-wants-call" : "booking-chat-only"}
                  onClick={() => setWantsCall(call)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors",
                    wantsCall === call
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  {call ? (
                    <Phone className="size-4 shrink-0" />
                  ) : (
                    <MessageSquareText className="size-4 shrink-0" />
                  )}
                  {t(
                    call
                      ? "lawyerPage.channelChatAndCall"
                      : "lawyerPage.channelChatOnly",
                  )}
                </button>
              ))}
            </div>
          )}
        </Step>

        {mode === "scheduled" && service && (
          <Step number={2} title={t("lawyerPage.stepTime")}>
            {availability.status === "loading" && (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            )}
            {availability.status === "error" && (
              <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                {t("lawyerPage.availabilityError")}
                <Button size="sm" variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
                  {t("home.retry")}
                </Button>
              </div>
            )}
            {availability.status === "ready" && day === null && (
              <p className="text-sm text-muted-foreground">
                {interpolate(t("lawyerPage.noSlotsAll"), {
                  days: availability.data.rules.scheduleHorizonDays,
                })}
              </p>
            )}
            {isPrefillSlotGone && (
              <div className="mb-3">
                <Notice tone="warning">{t("aiSuggest.prefillSlotGone")}</Notice>
              </div>
            )}
            {availability.status === "ready" && day !== null && (
              <>
                <div className="-mx-5 overflow-x-auto px-5 pb-1 [scrollbar-width:thin]">
                  <div className="flex w-max gap-2">
                    {days.map((item) => {
                      const [weekday, date] = splitDayLabel(dateFormat.format(item.date));
                      const selected = item.key === day.key;
                      const disabled = item.slots.length === 0;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          disabled={disabled}
                          aria-pressed={selected}
                          onClick={() => {
                            setPickedDay(item.key);
                            setPickedSlot(null);
                          }}
                          className={cn(
                            "flex w-16 flex-col items-center rounded-xl border py-2 text-xs transition-colors",
                            selected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-primary/40",
                            disabled && "cursor-not-allowed opacity-40 hover:border-border",
                          )}
                        >
                          <span className={cn("capitalize", !selected && "text-muted-foreground")}>
                            {weekday}
                          </span>
                          <span className="mt-0.5 text-sm font-semibold">{date}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {day.slots.map((item) => {
                    const selected = slot?.getTime() === item.getTime();
                    return (
                      <button
                        key={item.toISOString()}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setPickedSlot(item.toISOString())}
                        className={cn(
                          "h-9 rounded-lg border text-sm font-medium tabular-nums transition-colors",
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border hover:border-primary/40 hover:text-primary",
                        )}
                      >
                        {formatTime(item, locale)}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </Step>
        )}

        {mode === "instant" && service && (
          <Notice tone={isInstantReady ? "success" : "muted"}>
            {isInstantReady ? (
              interpolate(t("lawyerPage.instantReady"), { minutes: instantMinutes ?? 2 })
            ) : (
              <>
                {t("lawyerPage.instantUnavailable")}{" "}
                <button
                  type="button"
                  onClick={() => onModeChange("scheduled")}
                  className="font-medium text-primary hover:underline"
                >
                  {t("lawyerPage.modeScheduled")}
                </button>
              </>
            )}
          </Notice>
        )}

        {service && (
          <Step number={mode === "scheduled" ? 3 : 2} title={t("lawyerPage.stepProblem")}>
            <Textarea
              value={problem}
              onChange={(event) => setProblem(event.target.value)}
              placeholder={t("lawyerPage.problemPlaceholder")}
              maxLength={2000}
              className="min-h-24 text-sm"
            />
          </Step>
        )}

        {service && (
          <dl className="space-y-2 rounded-xl bg-muted/60 p-4 text-sm">
            <SummaryRow label={t("lawyerPage.summaryService")} value={service.name} />
            <SummaryRow
              label={t("lawyerPage.summaryTime")}
              value={
                mode === "instant"
                  ? t("lawyerPage.summaryTimeNow")
                  : slot
                    ? `${formatTime(slot, locale)} – ${formatTime(
                        new Date(slot.getTime() + service.durationMinutes * 60_000),
                        locale,
                      )}, ${dateFormat.format(slot)}`
                    : "—"
              }
            />
            <SummaryRow
              label={t("lawyerPage.summaryChannel")}
              value={`${t(
                channel === "call"
                  ? "lawyerPage.channelChatAndCall"
                  : "lawyerPage.channel.chat",
              )} · ${interpolate(t("lawyerPage.minutes"), {
                n: service.durationMinutes,
              })}`}
            />
            <div className="flex items-center justify-between border-t border-border pt-2">
              <dt className="font-medium">{t("lawyerPage.summaryTotal")}</dt>
              <dd className="text-lg font-bold text-primary">{formatVnd(service.price, locale)}</dd>
            </div>
          </dl>
        )}

        {isWrongRole && <Notice tone="muted">{t("lawyerPage.onlyUsers")}</Notice>}
        {preview && <Notice tone="muted">{t("lawyerPreview.bookingNotice")}</Notice>}

        <Button
          size="lg"
          className="w-full"
          disabled={!canSubmit}
          onClick={handleSubmit}
        >
          {mode === "instant" ? <Zap /> : <CalendarCheck />}
          {t(mode === "instant" ? "lawyerPage.submitInstant" : "lawyerPage.submitScheduled")}
        </Button>
      </div>

      {rules && (
        <div className="border-t border-border bg-muted/40 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Info className="size-4 text-primary" />
            {t("lawyerPage.rulesTitle")}
          </p>
          <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-muted-foreground">
            <Rule>{t("lawyerPage.ruleWallet")}</Rule>
            <Rule>
              {interpolate(t("lawyerPage.ruleRespond"), {
                hours: rules.requestResponseHours,
                minutes: instantMinutes,
              })}
            </Rule>
            <Rule>{interpolate(t("lawyerPage.ruleCancel"), { minutes: rules.cancelCutoffMinutes })}</Rule>
            <Rule>{t("lawyerPage.ruleSummary")}</Rule>
          </ul>
        </div>
      )}

      <BookingConfirmDialog key={draftKey} draft={draft} onClose={handleDialogClose} />
    </div>
  );
}

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-2.5 flex items-center gap-2 text-sm font-semibold">
        <span className="flex size-5 items-center justify-center rounded-full bg-primary/10 text-xs text-primary">
          {number}
        </span>
        {title}
      </p>
      {children}
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function Notice({
  tone,
  children,
}: {
  tone: "success" | "warning" | "muted";
  children: React.ReactNode;
}) {
  const Icon = tone === "success" ? Zap : CircleAlert;
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm",
        tone === "success" && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        tone === "warning" && "bg-amber-500/10 text-amber-700 dark:text-amber-300",
        tone === "muted" && "bg-muted text-muted-foreground",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function Rule({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
      <span>{children}</span>
    </li>
  );
}
