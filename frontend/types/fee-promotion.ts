// Fee programmes for lawyers (accountant-voucher.md § B8 L2), as the admin
// and the accountant see them (backend fee-promotion.mapper.ts).

export type FeePromotionAudience = "all" | "practice_areas" | "lawyers";
export type FeePromotionStatus = "scheduled" | "running" | "ended";

export interface FeePromotion {
  id: number;
  name: string;
  description: string | null;
  feePercent: number;
  startsAt: string;
  endsAt: string;
  audience: FeePromotionAudience;
  practiceAreas: { id: number; name: string }[];
  maxConsultationsPerLawyer: number | null;
  status: FeePromotionStatus;
  endedAt: string | null;
  createdBy: { id: number; name: string } | null;
  endedBy: { id: number; name: string } | null;
  createdAt: string;
  memberCount: number;
  usedCount: number;
}

// Emails of a list programme that are not an approved lawyer's.
export interface CreatedFeePromotion extends FeePromotion {
  notFound: string[];
}

export interface FeePromotionPayload {
  name: string;
  description?: string;
  feePercent: number;
  startsAt: string;
  endsAt: string;
  audience: FeePromotionAudience;
  practiceAreaIds?: number[];
  emails?: string[];
  maxConsultationsPerLawyer?: number | null;
}

export interface FeePromotionMember {
  lawyerProfileId: number;
  slug: string;
  name: string;
  email: string;
  joinedAt: string;
  notified: boolean;
  usedCount: number;
}
