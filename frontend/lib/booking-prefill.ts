import type { BookingMode } from "@/components/lawyer-page/lawyer-booking-panel";
import type { ChatBookingDraft } from "@/types/chat";

// A booking the AI assistant filled in (step 9c), carried in the lawyer
// page's URL so the booking panel opens already filled — the user checks it
// and books themselves. Only the choices travel; the panel re-reads the
// service, price and free times live, and POST /consultations checks
// everything again.
export interface BookingPrefill {
  mode: BookingMode;
  serviceId: number;
  // UTC ISO start of a scheduled booking; null for an instant one.
  startAt: string | null;
  problem: string;
}

export function bookingPrefillHref(draft: ChatBookingDraft): string {
  const params = new URLSearchParams({
    mode: draft.mode,
    service: String(draft.serviceId),
    problem: draft.problemDescription,
  });
  if (draft.mode === "scheduled" && draft.startAt) params.set("start", draft.startAt);
  return `/lawyers/${draft.lawyerSlug}?${params.toString()}#booking`;
}

// Anything malformed is ignored rather than half-applied: without a valid
// service the page opens as it would from any other link.
export function parseBookingPrefill(params: URLSearchParams): BookingPrefill | null {
  const serviceId = Number(params.get("service"));
  if (!Number.isInteger(serviceId) || serviceId <= 0) return null;
  const mode: BookingMode = params.get("mode") === "instant" ? "instant" : "scheduled";
  const start = params.get("start");
  const startAt =
    mode === "scheduled" && start && !Number.isNaN(Date.parse(start))
      ? new Date(start).toISOString()
      : null;
  return {
    mode,
    serviceId,
    startAt,
    problem: (params.get("problem") ?? "").slice(0, 2000),
  };
}
