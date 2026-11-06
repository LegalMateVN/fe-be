import { Review } from './entities/review.entity';

// Reviews sit on a public page and a consultation can be about something
// private (a divorce, a criminal case), so even a non-anonymous reviewer is
// shown as family name + initials: "Nguyễn Văn An" -> "Nguyễn V. A."
export function maskReviewerName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return `${words[0].charAt(0).toUpperCase()}.`;
  const initials = words
    .slice(1)
    .map((word) => `${word.charAt(0).toUpperCase()}.`)
    .join(' ');
  return `${words[0]} ${initials}`;
}

// Expects consultation and user (withDeleted) loaded.
export function toPublicReview(review: Review) {
  return {
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
    // null = anonymous (by choice, or the account was deleted since); the
    // FE shows its own label.
    reviewerName:
      review.isAnonymous || review.user.deletedAt
        ? null
        : maskReviewerName(review.user.name),
    serviceName: review.consultation.serviceName,
    channel: review.consultation.channel,
  };
}

// The reviewer's own view of their review, also shown to the lawyer of the
// consultation (who knows the client anyway; anonymity is about the
// public profile).
export function toConsultationReview(review: Review) {
  return {
    rating: review.rating,
    comment: review.comment,
    isAnonymous: review.isAnonymous,
    isHidden: review.isHidden,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

export type ConsultationReview = ReturnType<typeof toConsultationReview>;

// For moderation: the real reviewer, whatever they chose to show publicly.
// Expects user (withDeleted), consultation and lawyerProfile.user loaded.
export function toAdminReview(review: Review) {
  return {
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    isAnonymous: review.isAnonymous,
    isHidden: review.isHidden,
    createdAt: review.createdAt,
    reviewer: {
      id: review.user.id,
      name: review.user.name,
      email: review.user.email,
      isDeleted: review.user.deletedAt !== null,
    },
    lawyer: {
      // The admin's page of that lawyer (/admin/lawyers/:id), not the
      // public one: admins don't use the public site.
      profileId: review.lawyerProfile.id,
      name: review.lawyerProfile.user.name,
    },
    serviceName: review.consultation.serviceName,
    consultationSlug: review.consultation.slug,
  };
}

export type AdminReview = ReturnType<typeof toAdminReview>;
