import type { ServiceChannel } from "@/types/lawyer";
import type { ConsultationReport } from "@/types/report";

// Mirrors backend/src/modules/consultation (consultation.enums.ts,
// consultation.mapper.ts).

export type ConsultationMode = "scheduled" | "instant";

export type ConsultationStatus =
  | "requested"
  | "confirmed"
  | "in_progress"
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

export type CancelledBy = "client" | "lawyer";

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
  channel: ServiceChannel;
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
  outcome: ConsultationOutcome | null;
  completedAt: string | null;
  createdAt: string;
}

export interface ClientConsultation extends ConsultationBase {
  lawyer: ConsultationPerson & { slug: string };
  actions: { canCancel: boolean; cancelDeadline: string | null };
}

export interface LawyerConsultation extends ConsultationBase {
  client: ConsultationPerson;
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

export interface ClientConsultationDetail extends ClientConsultation {
  review: ConsultationReview | null;
  canReview: boolean;
  // The client's own reports on it, newest first.
  reports: ConsultationReport[];
  canReport: boolean;
  canDispute: boolean;
  disputeDeadline: string | null;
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

export type ClientConsultationTab = "upcoming" | "past";
export type LawyerConsultationTab = "requests" | "upcoming" | "past";

export interface ConsultationOutcomePayload {
  summary: string;
  legalBasis: string;
  recommendations: string;
}

export interface CreateConsultationPayload {
  serviceId: number;
  startAt: string;
  problemDescription: string;
}
