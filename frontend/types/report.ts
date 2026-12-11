import type {
  ConsultationMode,
  ConsultationOutcome,
  ConsultationStatus,
  SettlementStatus,
} from "@/types/consultation";
import type { ConsultationChannel } from "@/types/lawyer";

// Mirrors backend/src/modules/report (report.enums.ts, report.mapper.ts).

// dispute_refund is the dispute of a consultation.
export type ReportCategory = "misconduct" | "quality" | "dispute_refund" | "other";
export type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

// A report as the client sees it on their consultation; the dispute as the
// lawyer sees it there.
export interface ConsultationReport {
  id: number;
  category: ReportCategory;
  status: ReportStatus;
  description: string;
  adminNote: string | null;
  refundAmount: number | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface CreateReportPayload {
  category: ReportCategory;
  description: string;
}

interface ReportPerson {
  name: string;
  email: string;
  isDeleted: boolean;
}

export interface AdminReport extends ConsultationReport {
  reporter: ReportPerson & { id: number };
  lawyer: ReportPerson & { slug: string };
  consultation: {
    slug: string;
    mode: ConsultationMode;
    channel: ConsultationChannel;
    status: ConsultationStatus;
    settlementStatus: SettlementStatus;
    serviceName: string;
    startAt: string;
    endAt: string;
    price: number;
    // A voucher's discount and what the client paid: the most a dispute
    // can give back (accountant-voucher.md § B5).
    discountAmount: number;
    paidAmount: number;
    platformFee: number;
    lawyerEarning: number;
    settleAt: string | null;
    completedAt: string | null;
    problemDescription: string;
    outcome: ConsultationOutcome | null;
  };
}

export type ReportStatusFilter = "open" | "closed";

export interface ResolveReportPayload {
  outcome: "resolved" | "dismissed";
  adminNote: string;
  refundAmount?: number;
}
