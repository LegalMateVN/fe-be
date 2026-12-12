// What the audit log records (accountant-voucher.md § A3). An action is
// '<targetType>.<verb>', snake_case. Add new ones at the end of your own
// group (accountant-voucher.md § 0.3), and their labels to the frontend's
// messages (adminAuditLogs.actions.*).

export enum AuditTargetType {
  // ── Hoàng ──
  WALLET = 'wallet', // targetId = the wallet owner's user id
  USER = 'user',
  REPORT = 'report',
  PLATFORM_SETTINGS = 'platform_settings',
  LAWYER_FEE_PROMOTION = 'lawyer_fee_promotion',
  // ── Hùng ──
  WITHDRAWAL = 'withdrawal',
  PAYOUT_BATCH = 'payout_batch',
  PROMOTION_FUND = 'promotion_fund', // no targetId: the fund is one wallet
  PROMOTION_FUNDING = 'promotion_funding',
  VOUCHER_CAMPAIGN = 'voucher_campaign',
}

export enum AuditAction {
  // ── Hoàng ──
  WALLET_ADJUSTED = 'wallet.adjusted',
  USER_FORCE_DELETED = 'user.force_deleted',
  REPORT_DISPUTE_REFUNDED = 'report.dispute_refunded',
  REPORT_DISPUTE_DISMISSED = 'report.dispute_dismissed',
  PLATFORM_SETTINGS_UPDATED = 'platform_settings.updated',
  VOUCHER_CAMPAIGN_GRANTED = 'voucher_campaign.granted',
  LAWYER_FEE_PROMOTION_CREATED = 'lawyer_fee_promotion.created',
  LAWYER_FEE_PROMOTION_ENDED = 'lawyer_fee_promotion.ended',
  // ── Hùng ──
  WITHDRAWAL_PAYOUT_SENT = 'withdrawal.payout_sent',
  WITHDRAWAL_PAYOUT_SUCCEEDED = 'withdrawal.payout_succeeded',
  WITHDRAWAL_PAYOUT_FAILED = 'withdrawal.payout_failed',
  WITHDRAWAL_PAID_MANUAL = 'withdrawal.paid_manual',
  WITHDRAWAL_REJECTED = 'withdrawal.rejected',
  WITHDRAWAL_STATEMENT_PRINTED = 'withdrawal.statement_printed',
  PAYOUT_BATCH_CREATED = 'payout_batch.created',
  PAYOUT_BATCH_STATEMENT_PRINTED = 'payout_batch.statement_printed',
  PROMOTION_FUNDING_PAYOS_CREATED = 'promotion_funding.payos_created',
  PROMOTION_FUNDING_PAYOS_CANCELLED = 'promotion_funding.payos_cancelled',
  PROMOTION_FUNDING_PAID = 'promotion_funding.paid',
  PROMOTION_FUNDING_AMOUNT_MISMATCH = 'promotion_funding.amount_mismatch',
  PROMOTION_FUNDING_MANUAL = 'promotion_funding.manual',
  PROMOTION_FUNDING_FROM_REVENUE = 'promotion_funding.from_revenue',
  PROMOTION_FUND_RETURNED_TO_REVENUE = 'promotion_fund.returned_to_revenue',
  VOUCHER_CAMPAIGN_CREATED = 'voucher_campaign.created',
  VOUCHER_CAMPAIGN_UPDATED = 'voucher_campaign.updated',
  VOUCHER_CAMPAIGN_SUBMITTED = 'voucher_campaign.submitted',
  VOUCHER_CAMPAIGN_APPROVED = 'voucher_campaign.approved',
  VOUCHER_CAMPAIGN_REJECTED = 'voucher_campaign.rejected',
  VOUCHER_CAMPAIGN_ENDED = 'voucher_campaign.ended',
  VOUCHER_CAMPAIGN_FINISHED = 'voucher_campaign.finished',
  // K4, manual payout batches (§ A4.2)
  WITHDRAWAL_BATCHED_MANUAL = 'withdrawal.batched_manual',
  WITHDRAWAL_MANUAL_FAILED = 'withdrawal.manual_failed',
  WITHDRAWAL_RETURNED_TO_QUEUE = 'withdrawal.returned_to_queue',
  PAYOUT_BATCH_CONFIRMED = 'payout_batch.confirmed',
  PAYOUT_BATCH_CANCELLED = 'payout_batch.cancelled',
}

// Who acted. `system` is the cron or PayOS reporting back.
export enum AuditActorRole {
  ADMIN = 'admin',
  ACCOUNTANT = 'accountant',
  SYSTEM = 'system',
}
