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
  // To every admin, when an approved lawyer submits a credential update.
  // data: { lawyerProfileId, lawyerName }
  LAWYER_CREDENTIAL_UPDATE_SUBMITTED = 'lawyer_credential_update_submitted',
  // To the lawyer. data: {}
  CREDENTIAL_UPDATE_APPROVED = 'credential_update_approved',
  // To the lawyer. data: { reason }
  CREDENTIAL_UPDATE_REJECTED = 'credential_update_rejected',
  // To the lawyer, when a client books a scheduled consultation.
  // data: { consultationSlug, clientName, serviceName, startAt (ISO) }
  CONSULTATION_REQUESTED = 'consultation_requested',
  // To the user or lawyer whose top-up was paid. data: { amount, provider }
  TOPUP_SUCCEEDED = 'topup_succeeded',
  // To the owner, once an admin transferred the money. data: { amount, reference }
  WITHDRAWAL_PAID = 'withdrawal_paid',
  // To the owner; the money is back in their wallet. data: { amount, reason }
  WITHDRAWAL_REJECTED = 'withdrawal_rejected',
}
