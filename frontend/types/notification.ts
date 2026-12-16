// Mirrors NotificationType on the backend
// (src/modules/notification/enums/notification-type.enum.ts). Each type has
// a "notification.<type>" translation that renders the text from `data`.
export type NotificationType =
  | "lawyer_verification_submitted"
  | "verification_approved"
  | "verification_rejected"
  | "lawyer_credential_update_submitted"
  | "credential_update_approved"
  | "credential_update_rejected"
  | "consultation_requested"
  | "instant_request_incoming"
  | "consultation_confirmed"
  | "consultation_rejected"
  | "consultation_expired"
  | "consultation_cancelled"
  | "consultation_reminder"
  | "consultation_started"
  | "summary_required"
  | "consultation_ended"
  | "consultation_absence_reminder"
  | "consultation_absence_cancellable"
  | "consultation_completed"
  | "new_message"
  | "call_missed"
  | "review_received"
  | "review_updated"
  | "report_submitted"
  | "dispute_opened"
  | "dispute_resolved"
  | "dispute_dismissed"
  | "report_resolved"
  | "withdrawal_requested"
  | "withdrawal_payout_failed"
  | "topup_succeeded"
  | "withdrawal_paid"
  | "withdrawal_rejected"
  | "withdrawal_transfer_failed"
  // The promotion fund and voucher campaigns (accountant-voucher.md § B).
  | "voucher_campaign_submitted"
  | "voucher_campaign_approved"
  | "voucher_campaign_rejected"
  | "voucher_campaign_ended"
  | "promotion_funded"
  // The new-lawyer fee (accountant-voucher.md § B8 L1).
  | "new_lawyer_fee_started"
  | "new_lawyer_fee_ending"
  | "new_lawyer_fee_ended"
  // Fee programmes (accountant-voucher.md § B8 L2).
  | "fee_promotion_joined"
  | "fee_promotion_ending"
  | "fee_promotion_ended"
  // A voucher the admin handed out (accountant-voucher.md § B4 step 3).
  | "voucher_granted";

export interface AppNotification {
  id: number;
  type: NotificationType;
  data: Record<string, string | number | null>;
  readAt: string | null;
  createdAt: string;
}
