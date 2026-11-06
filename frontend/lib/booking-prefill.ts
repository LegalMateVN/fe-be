import type { BookingMode } from "@/components/lawyer-page/lawyer-booking-panel";
import type { ChatBookingDraft } from "@/types/chat";
import type { ConsultationChannel } from "@/types/lawyer";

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
  // Whether to open with "messages + call" ticked. Only a wish: the panel
  // resolves it against the chosen package, which may not offer calls.
  channel: ConsultationChannel;
  // Who filled the panel in, so it says the right thing above the form.
  origin: "assistant" | "rebook";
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
    channel: params.get("channel") === "call" ? "call" : "chat",
    origin: params.get("from") === "rebook" ? "rebook" : "assistant",
  };
}

// "Book again" on a consultation that is over: the same lawyer, opened on the
// package and the channel of the finished one so the client only picks a new
// time (or sends an instant request). Without a package — the lawyer retired
// it — the panel opens on its own first option, which is also why the mode is
// left out then: a prefill without a valid service is ignored.
export function rebookHref(args: {
  lawyerSlug: string;
  serviceId: number | null;
  mode: BookingMode;
  channel: ConsultationChannel;
}): string {
  if (args.serviceId === null) return `/lawyers/${args.lawyerSlug}#booking`;
  const params = new URLSearchParams({
    mode: args.mode,
    service: String(args.serviceId),
    channel: args.channel,
    from: "rebook",
  });
  return `/lawyers/${args.lawyerSlug}?${params.toString()}#booking`;
}
