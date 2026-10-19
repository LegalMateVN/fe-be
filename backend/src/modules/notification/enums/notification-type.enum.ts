// Each value has a matching FE translation key that renders the text from
// Notification.data. Later phases add their types here (full list in
// phase2-data-model.md §8).
export enum NotificationType {
  // To every admin, when a lawyer submits their profile for review.
  // data: { lawyerProfileId, lawyerName }
  LAWYER_VERIFICATION_SUBMITTED = 'lawyer_verification_submitted',
  // To the lawyer. data: {}
  VERIFICATION_APPROVED = 'verification_approved',
  // To the lawyer. data: { reason }
  VERIFICATION_REJECTED = 'verification_rejected',
}
