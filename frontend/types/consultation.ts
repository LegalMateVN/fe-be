import type { ServiceChannel } from "@/types/lawyer";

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

export interface ClientConsultation {
  slug: string;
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
  lawyer: { slug: string; name: string };
  createdAt: string;
}

export interface CreateConsultationPayload {
  serviceId: number;
  startAt: string;
  problemDescription: string;
}
