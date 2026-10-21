import type { TimeRange } from "@/types/lawyer";

// Helpers for the lawyer's own hours editor (/lawyer/schedule). Times are
// the browser's local time, like the booking panel (lib/booking-slots.ts).

export interface ScheduleDay {
  // Local "YYYY-MM-DD".
  key: string;
  date: Date;
}

export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// Today and the next horizonDays - 1 days: every window on them ends
// within the backend's horizon (now + horizonDays).
export function horizonDays(horizonDays: number, now: Date = new Date()): ScheduleDay[] {
  return Array.from({ length: horizonDays }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    return { key: dayKey(date), date };
  });
}

// Minutes since midnight on the step grid, from 00:00 to 24:00.
export function timeOptions(stepMinutes: number): number[] {
  return Array.from({ length: Math.floor(1440 / stepMinutes) + 1 }, (_, i) => i * stepMinutes);
}

export function formatMinutes(minutes: number): string {
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  return `${hours}:${String(minutes % 60).padStart(2, "0")}`;
}

// The same [start, end) on each picked day. 24:00 is the next midnight.
export function buildWindows(
  dayKeys: string[],
  startMinutes: number,
  endMinutes: number,
): TimeRange[] {
  return [...dayKeys].sort().map((key) => {
    const [year, month, day] = key.split("-").map(Number);
    return {
      startAt: new Date(year, month - 1, day, 0, startMinutes).toISOString(),
      endAt: new Date(year, month - 1, day, 0, endMinutes).toISOString(),
    };
  });
}

// Windows grouped under the day they start on.
export function groupByDay<T extends TimeRange>(windows: T[]): Map<string, T[]> {
  const byDay = new Map<string, T[]>();
  for (const window of windows) {
    const key = dayKey(new Date(window.startAt));
    byDay.set(key, [...(byDay.get(key) ?? []), window]);
  }
  return byDay;
}

// What the lawyer keeps of a price after the platform fee. Indicative: the
// split is fixed on each consultation when it's booked.
export function lawyerEarning(price: number, feePercent: number): number {
  return price - Math.round((price * feePercent) / 100);
}
