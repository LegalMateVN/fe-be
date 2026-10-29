// Pure rules for booking a consultation (phase2-data-model.md §4), free of
// DB/Nest dependencies so they're unit-tested directly
// (consultation-booking.rules.spec.ts). The limits come from
// PlatformSettings, which admins can change.

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

export interface TimeRangeInput {
  startAt: Date;
  endAt: Date;
}

export interface BookingTimeRules {
  slotStepMinutes: number;
  scheduleHorizonDays: number;
}

export type BookingTimeViolation = 'step' | 'past' | 'horizon';

// The same start times the booking panel offers (lib/booking-slots.ts): on
// the slotStepMinutes grid counted from the epoch, in the future, and
// ending within the horizon (the panel clips windows to it). Being inside
// an open window and free of other bookings is checked against the DB.
export function findBookingTimeViolation(
  range: TimeRangeInput,
  now: Date,
  rules: BookingTimeRules,
): BookingTimeViolation | null {
  const start = range.startAt.getTime();
  const stepMs = rules.slotStepMinutes * MINUTE_MS;
  if (Number.isNaN(start) || start % stepMs !== 0) return 'step';
  if (start <= now.getTime()) return 'past';
  if (
    range.endAt.getTime() >
    now.getTime() + rules.scheduleHorizonDays * DAY_MS
  ) {
    return 'horizon';
  }
  return null;
}

export function bookingEnd(startAt: Date, durationMinutes: number): Date {
  return new Date(startAt.getTime() + durationMinutes * MINUTE_MS);
}

export interface PriceSplit {
  platformFee: number;
  lawyerEarning: number;
}

// Copied onto the consultation at hire time. The fee % has two decimals
// (numeric(5,2)), so it's taken in hundredths of a percent to keep the
// multiplication in exact integers; the fee is rounded to whole VND and
// the lawyer gets the rest, so the two always add up to the price
// (CHK_Consultations_split).
export function splitPrice(
  price: number,
  platformFeePercent: number,
): PriceSplit {
  const basisPoints = Math.round(platformFeePercent * 100);
  const platformFee = Math.round((price * basisPoints) / 10_000);
  return { platformFee, lawyerEarning: price - platformFee };
}

// A scheduled request must be answered within requestResponseHours, or by
// the start if that comes first.
export function scheduledRespondBy(
  now: Date,
  startAt: Date,
  requestResponseHours: number,
): Date {
  return new Date(
    Math.min(now.getTime() + requestResponseHours * HOUR_MS, startAt.getTime()),
  );
}

// An instant request rings for instantResponseSeconds; unanswered, it
// expires and the client is refunded.
export function instantRespondBy(
  now: Date,
  instantResponseSeconds: number,
): Date {
  return new Date(now.getTime() + instantResponseSeconds * 1000);
}
