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
  // The rest of a consultation's life (phase2-data-model.md §4). Every one
  // carries { consultationSlug, serviceName, startAt (ISO), name } where
  // name is the other side; the extra fields are listed per type.
  // To the client: the lawyer accepted.
  CONSULTATION_CONFIRMED = 'consultation_confirmed',
  // To the client. + { amount (refunded), reason (or null) }
  CONSULTATION_REJECTED = 'consultation_rejected',
  // To the client, nobody answered in time. + { amount (refunded) }
  CONSULTATION_EXPIRED = 'consultation_expired',
  // To the other side. + { reason (or null) }; + { amount } to the client.
  CONSULTATION_CANCELLED = 'consultation_cancelled',
  // To both, reminderBeforeMinutes ahead. + { minutes }
  CONSULTATION_REMINDER = 'consultation_reminder',
  // To both, at the start time.
  CONSULTATION_STARTED = 'consultation_started',
  // To the lawyer, when the time is up and the outcome is still missing.
  SUMMARY_REQUIRED = 'summary_required',
  // To the client, with the lawyer's outcome.
  CONSULTATION_COMPLETED = 'consultation_completed',
  // To the lawyer, when the client reviews a consultation.
  // data: { consultationSlug, serviceName, rating, name (the client) }
  REVIEW_RECEIVED = 'review_received',
  // To the lawyer, when the client changes the rating or the comment.
  // data: { consultationSlug, serviceName, rating, previousRating, name }
  REVIEW_UPDATED = 'review_updated',
  // To the user or lawyer whose top-up was paid. data: { amount, provider }
  TOPUP_SUCCEEDED = 'topup_succeeded',
  // To the owner, once an admin transferred the money. data: { amount, reference }
  WITHDRAWAL_PAID = 'withdrawal_paid',
  // To the owner; the money is back in their wallet. data: { amount, reason }
  WITHDRAWAL_REJECTED = 'withdrawal_rejected',
}
