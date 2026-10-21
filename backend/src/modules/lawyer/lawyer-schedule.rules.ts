// Pure rules for what a lawyer offers (LawyerServices) and when they can be
// booked (LawyerAvailabilities), phase2-data-model.md §3.1. Kept free of
// DB/Nest dependencies so they're unit-tested directly
// (lawyer-schedule.rules.spec.ts). The limits come from PlatformSettings,
// which admins can change, so they're checked here rather than as CHECKs.

export const MAX_SERVICES = 20;
export const MAX_SERVICE_DURATION_MINUTES = 240;
// One request covers at most the whole horizon with a few windows a day.
export const MAX_WINDOWS_PER_REQUEST = 60;

export interface ServiceRules {
  slotStepMinutes: number;
  minServicePrice: number;
  maxServicePrice: number;
}

export interface ServiceCheckInput {
  durationMinutes: number;
  price: number;
  allowScheduled: boolean;
  allowInstant: boolean;
}

export type ServiceViolation = 'durationStep' | 'priceRange' | 'notBookable';

// Only an active service needs to pass: an inactive one can't be booked,
// so a lawyer can always switch off a service whose price fell outside a
// range the admin changed later.
export function findServiceViolation(
  input: ServiceCheckInput,
  rules: ServiceRules,
): ServiceViolation | null {
  if (!input.allowScheduled && !input.allowInstant) return 'notBookable';
  if (
    input.durationMinutes <= 0 ||
    input.durationMinutes % rules.slotStepMinutes !== 0
  ) {
    return 'durationStep';
  }
  if (
    input.price < rules.minServicePrice ||
    input.price > rules.maxServicePrice
  ) {
    return 'priceRange';
  }
  return null;
}

export interface WindowRules {
  slotStepMinutes: number;
  scheduleHorizonDays: number;
}

export interface WindowInput {
  startAt: Date;
  endAt: Date;
}

export type WindowViolation = 'range' | 'step' | 'past' | 'horizon';

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

// A window may have started already (opening the rest of today is
// normal); bookable start times are cut from it in the future only. Both
// ends sit on the slotStepMinutes grid, counted from the epoch like the
// booking panel's (lib/booking-slots.ts), so every start time the panel
// offers is inside the window exactly.
export function findWindowViolation(
  window: WindowInput,
  now: Date,
  rules: WindowRules,
): WindowViolation | null {
  const start = window.startAt.getTime();
  const end = window.endAt.getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return 'range';
  }
  const stepMs = rules.slotStepMinutes * MINUTE_MS;
  if (start % stepMs !== 0 || end % stepMs !== 0) return 'step';
  if (end <= now.getTime()) return 'past';
  if (end > now.getTime() + rules.scheduleHorizonDays * DAY_MS) {
    return 'horizon';
  }
  return null;
}
