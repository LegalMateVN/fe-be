import { ConsultationStatus } from '../consultation/enums/consultation.enums';
import { canReview } from './review.rules';

describe('canReview', () => {
  it('is open once the consultation took place', () => {
    expect(canReview(ConsultationStatus.COMPLETED)).toBe(true);
    expect(canReview(ConsultationStatus.DISPUTED)).toBe(true);
  });

  it.each([
    ConsultationStatus.REQUESTED,
    ConsultationStatus.CONFIRMED,
    ConsultationStatus.IN_PROGRESS,
    ConsultationStatus.REJECTED,
    ConsultationStatus.EXPIRED,
    ConsultationStatus.CANCELLED,
  ])('is closed while %s', (status) => {
    expect(canReview(status)).toBe(false);
  });
});
