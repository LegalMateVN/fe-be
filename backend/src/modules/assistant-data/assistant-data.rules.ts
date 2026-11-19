import { BadRequestException } from '@nestjs/common';
import { t } from 'src/i18n/messages';

// Pure helpers of the AI assistant's data routes (staff-ai-assistant.md).
// Everything the model reads or sends is Vietnam time, never UTC: a similar system's
// chatbot lost seven hours by comparing UTC timestamps with "today".

// Asia/Ho_Chi_Minh has no DST, so a fixed offset is exact.
const VN_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Ranges the model may ask for: a default when it gives none, and a cap so
// one question can't read years of rows.
export const DEFAULT_RANGE_DAYS = 30;
export const MAX_RANGE_DAYS = 366;

export interface DateRange {
  // Inclusive Vietnam calendar days, as the model sent or defaulted them.
  from: string;
  to: string;
  // [start, end) instants for the query: 00:00 of `from` to 00:00 after `to`.
  start: Date;
  end: Date;
}

// "2026-11-17" for the Vietnam calendar day `at` falls on.
export function vietnamDate(at: Date): string {
  return new Date(at.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

// "2026-11-17 09:30" in Vietnam time — what the model repeats to the user.
export function vietnamDateTime(at: Date): string {
  return new Date(at.getTime() + VN_OFFSET_MS)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ');
}

function vietnamMidnight(date: string): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) - VN_OFFSET_MS);
}

function isRealDate(date: string): boolean {
  return (
    DATE_PATTERN.test(date) &&
    new Date(`${date}T00:00:00Z`).toISOString().startsWith(date)
  );
}

// The days a question covers. Missing ends default to the last
// DEFAULT_RANGE_DAYS days up to today; a future `to` is fine (the schedule
// looks ahead).
export function resolveRange(
  from: string | undefined,
  to: string | undefined,
  now: Date,
  defaultDays = DEFAULT_RANGE_DAYS,
): DateRange {
  for (const date of [from, to]) {
    if (date !== undefined && !isRealDate(date)) {
      throw new BadRequestException(t('assistantData.badDate'));
    }
  }
  const toDate =
    to ??
    (from
      ? vietnamDate(
          new Date(
            vietnamMidnight(from).getTime() + (defaultDays - 1) * DAY_MS,
          ),
        )
      : vietnamDate(now));
  const fromDate =
    from ??
    vietnamDate(
      new Date(vietnamMidnight(toDate).getTime() - (defaultDays - 1) * DAY_MS),
    );

  const start = vietnamMidnight(fromDate);
  const end = new Date(vietnamMidnight(toDate).getTime() + DAY_MS);
  if (end <= start) {
    throw new BadRequestException(t('assistantData.badRange'));
  }
  if (end.getTime() - start.getTime() > MAX_RANGE_DAYS * DAY_MS) {
    throw new BadRequestException(t('assistantData.rangeTooLong'));
  }
  return { from: fromDate, to: toDate, start, end };
}

export interface TimeRange {
  startAt: Date;
  endAt: Date;
}

// The open windows minus the booked time, inside [from, to): what the
// lawyer can still be booked for. Windows and busy ranges may overlap and
// come in any order.
export function freeRanges(
  windows: TimeRange[],
  busy: TimeRange[],
  from: Date,
  to: Date,
): TimeRange[] {
  const taken = [...busy].sort(
    (a, b) => a.startAt.getTime() - b.startAt.getTime(),
  );
  const free: TimeRange[] = [];
  const sorted = [...windows].sort(
    (a, b) => a.startAt.getTime() - b.startAt.getTime(),
  );
  for (const window of sorted) {
    let cursor = Math.max(window.startAt.getTime(), from.getTime());
    const stop = Math.min(window.endAt.getTime(), to.getTime());
    for (const range of taken) {
      if (cursor >= stop) break;
      const busyStart = range.startAt.getTime();
      const busyEnd = range.endAt.getTime();
      if (busyEnd <= cursor || busyStart >= stop) continue;
      if (busyStart > cursor) {
        free.push({ startAt: new Date(cursor), endAt: new Date(busyStart) });
      }
      cursor = Math.max(cursor, busyEnd);
    }
    if (cursor < stop) {
      free.push({ startAt: new Date(cursor), endAt: new Date(stop) });
    }
  }
  return mergeTouching(free);
}

function mergeTouching(ranges: TimeRange[]): TimeRange[] {
  const merged: TimeRange[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range.startAt.getTime() <= last.endAt.getTime()) {
      if (range.endAt > last.endAt) last.endAt = range.endAt;
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

// Free text someone else wrote (a client's problem, a review) is cut short
// before it reaches the model: enough to recognise the case, not a page.
export function excerpt(
  text: string | null | undefined,
  maxChars: number,
): string | null {
  if (!text) return null;
  const trimmed = text.trim();
  return trimmed.length <= maxChars
    ? trimmed
    : `${trimmed.slice(0, maxChars).trimEnd()}…`;
}

// Lower-case, no Vietnamese diacritics, single spaces: "Nguyễn  Văn Ân" and
// "nguyen van an" match, as people type names without accents.
export function foldName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// Whether every word the lawyer typed is a word of the client's name, so
// "an" finds "Nguyễn Văn An" but not "Trần Văn Toàn".
export function nameMatches(clientName: string, query: string): boolean {
  const words = new Set(foldName(clientName).split(' '));
  const wanted = foldName(query).split(' ').filter(Boolean);
  return wanted.length > 0 && wanted.every((word) => words.has(word));
}
