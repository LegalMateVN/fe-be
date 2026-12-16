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
  // To the lawyer, when a client asks for an instant consultation (§4,
  // "Luồng tư vấn ngay"); they have until respondBy to accept.
  // data: { consultationSlug, clientName, serviceName, respondBy (ISO) }
  INSTANT_REQUEST_INCOMING = 'instant_request_incoming',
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
  // + { byAdmin: 1 } when an admin cancelled it (an overdue consultation,
  // a forced deletion), { noShow: 1 } when the lawyer never joined.
  CONSULTATION_CANCELLED = 'consultation_cancelled',
  // To both, reminderBeforeMinutes ahead. + { minutes }
  CONSULTATION_REMINDER = 'consultation_reminder',
  // To both, at the start time.
  CONSULTATION_STARTED = 'consultation_started',
  // To the lawyer, when the room closes with the outcome still missing,
  // and again an hour and a day after the end while it is.
  SUMMARY_REQUIRED = 'summary_required',
  // To the client, when the room closes (roomGraceMinutes after the end)
  // with the outcome still to come: no more messages or calls, the lawyer
  // sends the outcome.
  CONSULTATION_ENDED = 'consultation_ended',
  // To the lawyer, when they have not turned up (no message, no call) a
  // few minutes before the client may cancel. + { minutes } (how long
  // until the client may).
  CONSULTATION_ABSENCE_REMINDER = 'consultation_absence_reminder',
  // To the client, when the lawyer still has not turned up
  // noShowCancelMinutes in: they may cancel with a full refund.
  CONSULTATION_ABSENCE_CANCELLABLE = 'consultation_absence_cancellable',
  // To the client, with the lawyer's outcome.
  CONSULTATION_COMPLETED = 'consultation_completed',
  // To the other side, when a message arrives in a consultation's chat
  // (step 6) — only while they have nothing unread in that thread yet, so
  // a burst of messages is one bell. data: { consultationSlug,
  // serviceName, name (the sender) }
  NEW_MESSAGE = 'new_message',
  // To whoever never picked up, when a call of theirs was given up on or
  // rang out (step 8). A refusal sends nothing: they know, and the caller
  // sees it in the room. data: { consultationSlug, serviceName, name (the
  // caller) }
  CALL_MISSED = 'call_missed',
  // To the lawyer, when the client reviews a consultation.
  // data: { consultationSlug, serviceName, rating, name (the client) }
  REVIEW_RECEIVED = 'review_received',
  // To the lawyer, when the client changes the rating or the comment.
  // data: { consultationSlug, serviceName, rating, previousRating, name }
  // (the same rating twice = only the comment changed; the FE words it so).
  REVIEW_UPDATED = 'review_updated',
  // Reports and disputes (step 7b). Every one carries { consultationSlug,
  // serviceName, lawyerName }, plus { reportId, name (the client) } when
  // filed.
  // To every admin, a report about a lawyer.
  REPORT_SUBMITTED = 'report_submitted',
  // To every admin and to the lawyer: the client disputes the consultation.
  DISPUTE_OPENED = 'dispute_opened',
  // To the client and the lawyer: decided with a refund. + { amount }
  DISPUTE_RESOLVED = 'dispute_resolved',
  // To the client and the lawyer: dismissed, the lawyer keeps the earning.
  DISPUTE_DISMISSED = 'dispute_dismissed',
  // To the reporter: an admin closed their report (see its adminNote).
  REPORT_RESOLVED = 'report_resolved',
  // To every admin, when someone asks to be paid out: the payout queue is
  // the one screen nobody watches by itself.
  // data: { withdrawalId, amount, name (the owner) }
  WITHDRAWAL_REQUESTED = 'withdrawal_requested',
  // To every admin, when PayOS refused or failed a payout and the request
  // went back in the queue (§3.3, "Chi hộ tự động").
  // data: { withdrawalId, amount, name, reason }
  WITHDRAWAL_PAYOUT_FAILED = 'withdrawal_payout_failed',
  // To the user or lawyer whose top-up was paid. data: { amount, provider }
  TOPUP_SUCCEEDED = 'topup_succeeded',
  // To the owner, once an admin transferred the money. data: { amount, reference }
  WITHDRAWAL_PAID = 'withdrawal_paid',
  // To the owner; the money is back in their wallet. data: { amount, reason }
  WITHDRAWAL_REJECTED = 'withdrawal_rejected',
  // To the owner, when a transfer failed (PayOS refused it, or the
  // accountant marked a line of a manual batch failed) and the request
  // went back to waiting; the money is still held. data: { amount, reason }
  WITHDRAWAL_TRANSFER_FAILED = 'withdrawal_transfer_failed',
  // ── Promotion fund and voucher campaigns (accountant-voucher.md § B) ──
  // To the accountant (and the admin, following): a campaign waits for its
  // budget to be approved. data: { campaignId, name, budget }
  VOUCHER_CAMPAIGN_SUBMITTED = 'voucher_campaign_submitted',
  // To the admins: the accountant approved it, it is running.
  // data: { campaignId, name, budget }
  VOUCHER_CAMPAIGN_APPROVED = 'voucher_campaign_approved',
  // To the admins, with the accountant's reason. data: { campaignId, name, reason }
  VOUCHER_CAMPAIGN_REJECTED = 'voucher_campaign_rejected',
  // To the admins: a running campaign ended, the accountant ending it
  // (reason "manual") or on its own (reason "period_over" / "quota_used_up").
  // data: { campaignId, name, reason, usedCount, quota, amount (spent), budget }
  VOUCHER_CAMPAIGN_ENDED = 'voucher_campaign_ended',
  // To the accountant and the admin: money paid in through PayOS reached
  // the fund. data: { fundingId, amount }
  PROMOTION_FUNDED = 'promotion_funded',
  // ── New-lawyer fee (accountant-voucher.md § B8 L1) ──
  // To the lawyer, each once, by NewLawyerFeeNoticeService: the lower fee
  // started (just after approval), ends in 24 hours, has ended.
  // data: { percent, standardPercent, endsAt (ISO) }
  NEW_LAWYER_FEE_STARTED = 'new_lawyer_fee_started',
  NEW_LAWYER_FEE_ENDING = 'new_lawyer_fee_ending',
  NEW_LAWYER_FEE_ENDED = 'new_lawyer_fee_ended',
  // ── Client vouchers (accountant-voucher.md § B4 step 3, V2) ──
  // To each client the admin handed a campaign's voucher to.
  // data: { campaignId, name, discountType, discountValue, maxDiscount,
  // endsAt (ISO) }
  VOUCHER_GRANTED = 'voucher_granted',

  // ── Fee programmes (accountant-voucher.md § B8 L2) ──
  // To each lawyer in one, by FeePromotionNoticeService: they are in (once
  // it runs), it ends in 24 hours, an admin ended it early.
  // data: { promotionId, name, percent, standardPercent, endsAt (ISO),
  // maxConsultations }
  FEE_PROMOTION_JOINED = 'fee_promotion_joined',
  FEE_PROMOTION_ENDING = 'fee_promotion_ending',
  FEE_PROMOTION_ENDED = 'fee_promotion_ended',
}
