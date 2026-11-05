import type { LawyerAvailability } from "@/types/lawyer";

// One day of the booking panel's date strip.
export interface BookingDay {
  // Local "YYYY-MM-DD", stable as a React key and for selection.
  key: string;
  date: Date;
  slots: Date[];
}

export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// Start times a service of `durationMinutes` can be booked at: inside an
// open window, on the slotStepMinutes grid, ending by the window's end,
// not overlapping booked time, and in the future (phase2-data-model.md
// §3.1 — windows aren't pre-cut, so every duration fits). Every day of the
// horizon is returned, empty ones included, so the strip doesn't jump.
//
// The grid is counted from the epoch: with a 30-minute step that lands on
// :00 and :30 in Vietnam (UTC+7, a whole-hour offset).
export function buildBookingDays(
  availability: LawyerAvailability,
  durationMinutes: number,
  now: Date = new Date(),
): BookingDay[] {
  const stepMs = availability.rules.slotStepMinutes * 60_000;
  const durationMs = durationMinutes * 60_000;
  const busy = availability.busy.map((range) => ({
    start: new Date(range.startAt).getTime(),
    end: new Date(range.endAt).getTime(),
  }));

  const slotsByDay = new Map<string, Date[]>();
  for (const window of availability.windows) {
    const windowStart = Math.max(new Date(window.startAt).getTime(), now.getTime());
    const windowEnd = new Date(window.endAt).getTime();
    for (
      let start = Math.ceil(windowStart / stepMs) * stepMs;
      start + durationMs <= windowEnd;
      start += stepMs
    ) {
      const end = start + durationMs;
      if (busy.some((range) => start < range.end && range.start < end)) continue;
      const slot = new Date(start);
      const key = dayKey(slot);
      const list = slotsByDay.get(key) ?? [];
      list.push(slot);
      slotsByDay.set(key, list);
    }
  }

  const days: BookingDay[] = [];
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i < availability.rules.scheduleHorizonDays; i += 1) {
    const date = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + i);
    const key = dayKey(date);
    days.push({ key, date, slots: slotsByDay.get(key) ?? [] });
  }
  return days;
}

export function formatVnd(amount: number, locale: "vi" | "en"): string {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTime(date: Date, locale: "vi" | "en"): string {
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

// "T3, 21/10" / "Tue, 10/21" -> ["T3", "21/10"], for two-line day buttons.
export function splitDayLabel(label: string): [string, string] {
  const [weekday, ...rest] = label.split(/,\s*/);
  return [weekday, rest.join(" ")];
}
