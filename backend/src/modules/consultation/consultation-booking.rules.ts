// Pure rules for booking a consultation (phase2-data-model.md §4), free of
// DB/Nest dependencies so they're unit-tested directly
// (consultation-booking.rules.spec.ts). The limits come from
// PlatformSettings, which admins can change.

import {
  ConsultationMode,
  ConsultationStatus,
} from './enums/consultation.enums';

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

// ── Hiring the same lawyer again ───────────────────────────────────────────

// The "book again" card on a finished consultation (§4): once the session is
// over its room is only there to read back, so a client who still wants to
// write or call books a new consultation with the same lawyer. Offered only
// after the consultation has ended for good — while it is live the room
// itself is the place — and never on a disputed one, which the two sides
// settle with an admin first.
const REBOOKABLE_STATUSES: readonly ConsultationStatus[] = [
  // Its room has closed; the outcome is still to come, but the client may
  // already want more of the lawyer's time.
  ConsultationStatus.AWAITING_SUMMARY,
  ConsultationStatus.COMPLETED,
  ConsultationStatus.CANCELLED,
  ConsultationStatus.REJECTED,
  ConsultationStatus.EXPIRED,
];

export function isRebookable(status: ConsultationStatus): boolean {
  return REBOOKABLE_STATUSES.includes(status);
}

// Why this lawyer cannot be hired again at all: their profile is closed to
// requests (not approved any more, account locked or deleted, or the
// "accepting requests" switch off), or they have no bookable service left.
export type RebookBlock = 'lawyer_unavailable' | 'no_service';

export interface RebookLawyerState {
  isApproved: boolean;
  isAcceptingRequests: boolean;
  // A locked or deleted account cannot be hired, the same way it drops out
  // of ConsultationBookingService.findBookableServiceOrThrow.
  isAccountOpen: boolean;
  // The services a client can still book, and which of them take instant
  // requests.
  activeServices: { id: number; allowsInstant: boolean }[];
  // Reachable for an instant request right now: `available_now` and nothing
  // of theirs in progress — the same `busy` LawyerPresenceService derives.
  isAvailableNow: boolean;
}

export interface RebookOffer {
  // The package of the finished consultation when the lawyer still offers
  // it, so the booking panel opens on the same one; null leaves the panel
  // on its own first option (the package was retired or its price changed
  // into a new row).
  serviceId: number | null;
  // Which half of the panel to open. Instant only when a request would go
  // through right now, so the client never lands on a tab that can do
  // nothing but say "not available"; otherwise scheduling, which always has
  // times to pick.
  mode: ConsultationMode;
  blockedReason: RebookBlock | null;
}

// Mirrors what ConsultationBookingService refuses a booking for, so the
// card never sends a client to a panel that cannot book anything. It is a
// hint, not a permission: the panel re-reads the services and free times,
// and POST /consultations checks all of it again.
export function rebookOffer(
  previous: { serviceId: number; mode: ConsultationMode },
  lawyer: RebookLawyerState,
): RebookOffer {
  const blocked = (reason: RebookBlock): RebookOffer => ({
    serviceId: null,
    mode: ConsultationMode.SCHEDULED,
    blockedReason: reason,
  });
  if (
    !lawyer.isApproved ||
    !lawyer.isAccountOpen ||
    !lawyer.isAcceptingRequests
  ) {
    return blocked('lawyer_unavailable');
  }
  if (lawyer.activeServices.length === 0) return blocked('no_service');
  const kept = lawyer.activeServices.find(
    (service) => service.id === previous.serviceId,
  );
  // Another instant consultation is only worth offering if it would be
  // taken now: the client asked for one last time, the lawyer is free, and
  // the package still takes instant requests.
  const instant =
    previous.mode === ConsultationMode.INSTANT &&
    lawyer.isAvailableNow &&
    kept?.allowsInstant === true;
  return {
    serviceId: kept?.id ?? null,
    mode: instant ? ConsultationMode.INSTANT : ConsultationMode.SCHEDULED,
    blockedReason: null,
  };
}
