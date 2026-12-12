import type { ChatCall } from "@/types/conversation";
import type { ConsultationChannel } from "@/types/lawyer";
import type { ConsultationInvoice } from "@/types/invoice";
import type { ConsultationReport } from "@/types/report";

// Mirrors backend/src/modules/consultation (consultation.enums.ts,
// consultation.mapper.ts).

export type ConsultationMode = "scheduled" | "instant";

export type ConsultationStatus =
  | "requested"
  | "confirmed"
  | "in_progress"
  // The room closed and the outcome is still to come.
  | "awaiting_summary"
  | "rejected"
  | "expired"
  | "cancelled"
  | "completed"
  | "disputed";

// Where the money is (phase2-data-model.md §6).
export type SettlementStatus =
  | "held"
  | "released"
  | "settled"
  | "refunded"
  | "partially_refunded";

// "admin" when a forced deletion of one side's account cancelled it.
export type CancelledBy = "client" | "lawyer" | "admin";

// The lawyer's "Kết quả tư vấn", required to complete a consultation.
export interface ConsultationOutcome {
  summary: string;
  legalBasis: string;
  recommendations: string;
  submittedAt: string;
}

// The other side. name is null for a deleted account (shown as "Tài khoản
// đã xoá").
export interface ConsultationPerson {
  name: string | null;
  avatarUrl: string | null;
}

interface ConsultationBase {
  slug: string;
  // The chat room for this pair; null on a booking made before step 6.
  conversationSlug: string | null;
  mode: ConsultationMode;
  channel: ConsultationChannel;
  status: ConsultationStatus;
  settlementStatus: SettlementStatus;
  startAt: string;
  endAt: string;
  respondBy: string;
  serviceName: string;
  price: number;
  problemDescription: string;
  cancelledBy: CancelledBy | null;
  // A cancellation's or a rejection's reason.
  cancelReason: string | null;
  // Cancelled because the lawyer never turned up (the no-show run, or the
  // client giving up on an absent lawyer).
  lawyerNoShow: boolean;
  outcome: ConsultationOutcome | null;
  completedAt: string | null;
  createdAt: string;
}

// A voucher spent on it (accountant-voucher.md § B4, V3): what it took off
// and what the client paid. voucher is null without one (or when it is gone).
export interface ConsultationVoucherPart {
  discountAmount: number;
  paidAmount: number;
  voucher: { name: string; code: string | null } | null;
}

export interface ClientConsultation extends ConsultationBase, ConsultationVoucherPart {
  lawyer: ConsultationPerson & { slug: string };
  actions: { canCancel: boolean; cancelDeadline: string | null };
}

export interface LawyerConsultation extends ConsultationBase {
  client: ConsultationPerson;
  // The fee charged and the standard one at hire time: lower while the
  // new-lawyer fee or a fee programme ran (the programme's name then).
  platformFeePercent: number;
  standardFeePercent: number;
  feePromotionName: string | null;
  platformFee: number;
  lawyerEarning: number;
  // When a released earning becomes withdrawable.
  settleAt: string | null;
  actions: {
    canRespond: boolean;
    canCancel: boolean;
    cancelDeadline: string | null;
    canSubmitSummary: boolean;
  };
}

// The client's review of a consultation, as the client and the lawyer see it.
export interface ConsultationReview {
  rating: number;
  comment: string | null;
  isAnonymous: boolean;
  // Hidden by an admin: off the public profile and the rating.
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
}

// Why hiring this lawyer again is not on offer: their profile is closed to
// requests, or they have no bookable package left.
export type RebookBlock = "lawyer_unavailable" | "no_service";

// Hiring the same lawyer again from a consultation that is over: the package to
// open the booking panel on (null when it is gone), and why the card cannot be
// offered at all. Only a hint — the panel reads the live services and free
// times, and POST /consultations checks everything again.
export interface ConsultationRebook {
  serviceId: number | null;
  // Which half of the booking panel to open: instant only when a request
  // would be taken right now, otherwise scheduling.
  mode: ConsultationMode;
  blockedReason: RebookBlock | null;
}

export interface ClientConsultationDetail extends ClientConsultation {
  review: ConsultationReview | null;
  canReview: boolean;
  // null while the consultation is still live, and on a disputed one.
  rebook: ConsultationRebook | null;
  // The client's own reports on it, newest first.
  reports: ConsultationReport[];
  canReport: boolean;
  canDispute: boolean;
  disputeDeadline: string | null;
  // Its VAT invoices, newest first: issued on completion, then cancelled or
  // replaced after a dispute refund.
  invoices: ConsultationInvoice[];
  // While it runs: whether the lawyer has turned up (a message, a call) and
  // from when the client may cancel if not; null outside it.
  attendance: ConsultationAttendance | null;
}

export interface ConsultationAttendance {
  lawyerPresent: boolean;
  cancelFrom: string;
  canCancel: boolean;
}

export interface LawyerConsultationDetail extends LawyerConsultation {
  review: ConsultationReview | null;
  dispute: ConsultationReport | null;
}

export interface ReviewPayload {
  rating: number;
  comment: string;
  isAnonymous: boolean;
}

export type ClientConsultationTab = "upcoming" | "in_progress" | "awaiting_summary" | "past";
export type LawyerConsultationTab =
  | "requests"
  | "upcoming"
  | "in_progress"
  | "awaiting_summary"
  | "past";
export type AdminConsultationTab = "all" | "overdue";

// Who acted on a consultation: one of its two sides, an admin (a forced
// deletion), or the cron.
export type ConsultationActor = "client" | "lawyer" | "admin" | "system";

// An account as an admin sees it: the real name, a deleted one's too.
export interface AdminConsultationPerson {
  id: number;
  name: string;
  email: string;
  isDeleted: boolean;
}

export interface AdminConsultation
  extends Omit<ConsultationBase, "cancelledBy">,
    ConsultationVoucherPart {
  cancelledBy: ConsultationActor | null;
  client: AdminConsultationPerson;
  lawyer: AdminConsultationPerson & { slug: string };
  platformFeePercent: number;
  standardFeePercent: number;
  feePromotionName: string | null;
  platformFee: number;
  lawyerEarning: number;
  settleAt: string | null;
  // Set once the time is up and the outcome is still missing.
  overdueSince: string | null;
}

// One line of ConsultationEvents (status_changed carries { from, to }).
export interface AdminConsultationEvent {
  type: string;
  actor: ConsultationActor;
  metadata: Record<string, string | number | null>;
  createdAt: string;
}

export interface AdminConsultationDetail extends AdminConsultation {
  // Oldest first.
  events: AdminConsultationEvent[];
  review: ConsultationReview | null;
  reports: ConsultationReport[];
  // Its messages can be read: past its time with no outcome, disputed or
  // reported (the evidence for a decision).
  transcriptAvailable: boolean;
}

// One message of the consultation, as an admin reads it.
export interface AdminConsultationMessage {
  id: string;
  type: string;
  sender: ConsultationActor;
  // The original, even when the sender unsent it.
  content: string;
  readAt: string | null;
  createdAt: string;
  // Absent from an older backend.
  recalledAt?: string | null;
  attachments?: {
    fileName: string;
    mimeType: string;
    size: number;
    durationMs: number | null;
  }[];
  replyTo?: {
    messageId: string;
    sender: ConsultationActor;
    excerpt: string;
    hasAttachments: boolean;
  } | null;
  reactions?: { emoji: string; by: ConsultationActor }[];
  // A call in the thread; `sender` is the one who called.
  call?: ChatCall | null;
}

export interface AdminConsultationFilters {
  tab: AdminConsultationTab;
  status?: ConsultationStatus;
  settlementStatus?: SettlementStatus;
  mode?: ConsultationMode;
  search?: string;
}

export interface ConsultationOutcomePayload {
  summary: string;
  legalBasis: string;
  recommendations: string;
}

// No time to pick: it starts when the lawyer accepts.
export interface CreateInstantConsultationPayload {
  serviceId: number;
  problemDescription: string;
  // One of the client's vouchers; the backend works out the discount.
  userVoucherId?: number;
}

export interface CreateConsultationPayload {
  serviceId: number;
  startAt: string;
  problemDescription: string;
  userVoucherId?: number;
}
