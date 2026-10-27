// Pure rules for writing a review (phase2-data-model.md §3.2), free of
// DB/Nest dependencies so they're unit-tested directly
// (review.rules.spec.ts).

import { ConsultationStatus } from '../consultation/enums/consultation.enums';

export const MAX_REVIEW_COMMENT_LENGTH = 1000;

// Only a consultation that actually took place: completed, or completed
// and then disputed (the client may still say how it went).
export function canReview(status: ConsultationStatus): boolean {
  return (
    status === ConsultationStatus.COMPLETED ||
    status === ConsultationStatus.DISPUTED
  );
}
