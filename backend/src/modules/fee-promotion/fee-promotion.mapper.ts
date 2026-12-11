import { FeePromotionOffer } from '../lawyer/lawyer-fee.rules';
import { LawyerFeePromotion } from './entities/lawyer-fee-promotion.entity';
import {
  FeePromotionAudience,
  FeePromotionStatus,
} from './enums/fee-promotion.enums';

// Scheduled until it starts, running until its end or an admin ends it.
export function feePromotionStatus(
  promotion: Pick<LawyerFeePromotion, 'startsAt' | 'endsAt' | 'endedAt'>,
  now: Date,
): FeePromotionStatus {
  const time = now.getTime();
  if (promotion.endedAt || promotion.endsAt.getTime() <= time) {
    return FeePromotionStatus.ENDED;
  }
  return promotion.startsAt.getTime() > time
    ? FeePromotionStatus.SCHEDULED
    : FeePromotionStatus.RUNNING;
}

export interface FeePromotionResponse {
  id: number;
  name: string;
  description: string | null;
  feePercent: number;
  startsAt: Date;
  endsAt: Date;
  audience: FeePromotionAudience;
  practiceAreas: { id: number; name: string }[];
  maxConsultationsPerLawyer: number | null;
  status: FeePromotionStatus;
  endedAt: Date | null;
  createdBy: { id: number; name: string } | null;
  endedBy: { id: number; name: string } | null;
  createdAt: Date;
  // Lawyers in it so far, and consultations hired at its fee (those not
  // refused, expired or cancelled).
  memberCount: number;
  usedCount: number;
}

// Created, with the emails of a list programme that are not an approved
// lawyer's.
export interface CreatedFeePromotionResponse extends FeePromotionResponse {
  notFound: string[];
}

export interface FeePromotionMemberResponse {
  lawyerProfileId: number;
  slug: string;
  name: string;
  email: string;
  joinedAt: Date;
  // Whether the "you are in" notice went out (it does once it runs).
  notified: boolean;
  usedCount: number;
}

export function toFeePromotionResponse(
  promotion: LawyerFeePromotion,
  counts: { memberCount: number; usedCount: number },
  now: Date,
): FeePromotionResponse {
  return {
    id: promotion.id,
    name: promotion.name,
    description: promotion.description,
    feePercent: promotion.feePercent,
    startsAt: promotion.startsAt,
    endsAt: promotion.endsAt,
    audience: promotion.audience,
    practiceAreas: (promotion.practiceAreas ?? []).map((area) => ({
      id: area.id,
      name: area.name,
    })),
    maxConsultationsPerLawyer: promotion.maxConsultationsPerLawyer,
    status: feePromotionStatus(promotion, now),
    endedAt: promotion.endedAt,
    createdBy: promotion.createdBy
      ? { id: promotion.createdBy.id, name: promotion.createdBy.name }
      : null,
    endedBy: promotion.endedBy
      ? { id: promotion.endedBy.id, name: promotion.endedBy.name }
      : null,
    createdAt: promotion.createdAt,
    memberCount: counts.memberCount,
    usedCount: counts.usedCount,
  };
}

// A programme as the lawyer sees it on their services page and card.
export interface FeePromotionOfferResponse {
  id: number;
  name: string;
  percent: number;
  endsAt: Date;
  maxConsultations: number | null;
  remaining: number | null;
}

export function toFeePromotionOfferResponse(
  offer: FeePromotionOffer,
): FeePromotionOfferResponse {
  return {
    id: offer.id,
    name: offer.name,
    percent: offer.percent,
    endsAt: offer.endsAt,
    maxConsultations: offer.maxConsultations,
    remaining: offer.remaining,
  };
}
