import { formatVnd } from "@/lib/booking-slots";
import type { Locale, TranslationKey } from "@/lib/i18n/translations";
import type { AuditLogEntry } from "@/types/audit-log";

type Translate = (key: TranslationKey) => string;

// What each logged action is called on screen and in the Excel file. A new
// backend action without a label here shows its raw code, so nothing is
// ever hidden.
export const AUDIT_ACTION_LABEL: Record<string, TranslationKey> = {
  "wallet.adjusted": "auditLog.action.walletAdjusted",
  "user.force_deleted": "auditLog.action.userForceDeleted",
  "report.dispute_refunded": "auditLog.action.disputeRefunded",
  "report.dispute_dismissed": "auditLog.action.disputeDismissed",
  "platform_settings.updated": "auditLog.action.settingsUpdated",
  "withdrawal.payout_sent": "auditLog.action.payoutSent",
  "withdrawal.payout_succeeded": "auditLog.action.payoutSucceeded",
  "withdrawal.payout_failed": "auditLog.action.payoutFailed",
  "withdrawal.paid_manual": "auditLog.action.paidManual",
  "withdrawal.rejected": "auditLog.action.withdrawalRejected",
  "withdrawal.statement_printed": "auditLog.action.withdrawalStatementPrinted",
  "payout_batch.created": "auditLog.action.batchCreated",
  "payout_batch.statement_printed": "auditLog.action.batchStatementPrinted",
  "withdrawal.batched_manual": "auditLog.action.batchedManual",
  "withdrawal.manual_failed": "auditLog.action.manualFailed",
  "withdrawal.returned_to_queue": "auditLog.action.returnedToQueue",
  "payout_batch.confirmed": "auditLog.action.batchConfirmed",
  "payout_batch.cancelled": "auditLog.action.batchCancelled",
  "promotion_funding.payos_created": "auditLog.action.fundingPayosCreated",
  "promotion_funding.payos_cancelled": "auditLog.action.fundingPayosCancelled",
  "promotion_funding.paid": "auditLog.action.fundingPaid",
  "promotion_funding.amount_mismatch": "auditLog.action.fundingMismatch",
  "promotion_funding.manual": "auditLog.action.fundingManual",
  "promotion_funding.from_revenue": "auditLog.action.fundingFromRevenue",
  "promotion_fund.returned_to_revenue": "auditLog.action.fundReturned",
  "voucher_campaign.created": "auditLog.action.campaignCreated",
  "voucher_campaign.updated": "auditLog.action.campaignUpdated",
  "voucher_campaign.submitted": "auditLog.action.campaignSubmitted",
  "voucher_campaign.approved": "auditLog.action.campaignApproved",
  "voucher_campaign.rejected": "auditLog.action.campaignRejected",
  "voucher_campaign.ended": "auditLog.action.campaignEnded",
  "voucher_campaign.finished": "auditLog.action.campaignFinished",
  "voucher_campaign.granted": "auditLog.action.campaignGranted",
  "lawyer_fee_promotion.created": "auditLog.action.feePromotionCreated",
  "lawyer_fee_promotion.ended": "auditLog.action.feePromotionEnded",
};

export const AUDIT_TARGET_LABEL: Record<string, TranslationKey> = {
  wallet: "auditLog.target.wallet",
  user: "auditLog.target.user",
  report: "auditLog.target.report",
  platform_settings: "auditLog.target.platformSettings",
  withdrawal: "auditLog.target.withdrawal",
  payout_batch: "auditLog.target.payoutBatch",
  promotion_fund: "auditLog.target.promotionFund",
  promotion_funding: "auditLog.target.promotionFunding",
  voucher_campaign: "auditLog.target.voucherCampaign",
  lawyer_fee_promotion: "auditLog.target.feePromotion",
};

const ROLE_LABEL: Record<string, TranslationKey> = {
  admin: "auditLog.role.admin",
  accountant: "auditLog.role.accountant",
  system: "auditLog.role.system",
};

export function auditActionText(t: Translate, action: string): string {
  const key = AUDIT_ACTION_LABEL[action];
  return key ? t(key) : action;
}

export function auditRoleText(t: Translate, role: string): string {
  const key = ROLE_LABEL[role];
  return key ? t(key) : role;
}

// "Kế toán Nguyễn A", or "Hệ thống" for the cron and PayOS.
export function auditActorText(t: Translate, entry: AuditLogEntry): string {
  const role = auditRoleText(t, entry.actor.role);
  if (entry.actor.role === "system") return role;
  return `${role} ${entry.actor.name ?? entry.actor.email ?? `#${entry.actor.id}`}`;
}

// "Lệnh rút LMW12", "Lô chi LMB261210-01", "Ví của người dùng #34" …
export function auditTargetText(t: Translate, entry: AuditLogEntry): string {
  const key = AUDIT_TARGET_LABEL[entry.targetType];
  const label = key ? t(key) : entry.targetType;
  if (entry.targetId === null) return label;
  if (entry.targetType === "withdrawal") return `${label} LMW${entry.targetId}`;
  const code = entry.data.code;
  if (entry.targetType === "payout_batch" && typeof code === "string") {
    return `${label} ${code}`;
  }
  return `${label} #${entry.targetId}`;
}

const MONEY_KEYS: [string, TranslationKey][] = [
  ["amount", "auditLog.detail.amount"],
  ["totalAmount", "auditLog.detail.amount"],
  ["refundAmount", "auditLog.detail.refundAmount"],
  ["refundedAmount", "auditLog.detail.refundAmount"],
  ["budget", "auditLog.detail.budget"],
];
const TEXT_KEYS: [string, TranslationKey][] = [
  ["name", "auditLog.detail.name"],
  ["payoutReference", "auditLog.detail.reference"],
  ["bankReference", "auditLog.detail.reference"],
  ["reason", "auditLog.detail.reason"],
  ["note", "auditLog.detail.note"],
  ["email", "auditLog.detail.email"],
];

// The few facts of a row worth reading, one line each: amounts in đồng,
// references, reasons, and for a settings change each value old → new.
export function auditDetailLines(
  t: Translate,
  entry: AuditLogEntry,
  locale: Locale,
): string[] {
  const data = entry.data;
  const lines: string[] = [];
  const seen = new Set<TranslationKey>();
  for (const [key, label] of MONEY_KEYS) {
    const value = data[key];
    if (typeof value === "number" && !seen.has(label)) {
      seen.add(label);
      lines.push(`${t(label)}: ${formatVnd(value, locale)}`);
    }
  }
  for (const [key, label] of TEXT_KEYS) {
    const value = data[key];
    if (typeof value === "string" && value.trim() && !seen.has(label)) {
      seen.add(label);
      lines.push(`${t(label)}: ${value}`);
    }
  }
  // A voucher hand-out: how many clients got one.
  if (typeof data.granted === "number") {
    lines.push(`${t("auditLog.detail.granted")}: ${data.granted}`);
  }
  if (Array.isArray(data.withdrawalIds)) {
    lines.push(
      `${t("auditLog.detail.requests")}: ${data.withdrawalIds
        .map((id) => `LMW${id}`)
        .join(", ")}`,
    );
  }
  const changes = data.changes;
  if (changes && typeof changes === "object") {
    for (const [key, change] of Object.entries(
      changes as Record<string, { from: unknown; to: unknown }>,
    )) {
      // Unknown keys translate to undefined: fall back to the field name.
      const name = t(`adminSettings.${key}` as TranslationKey) || key;
      lines.push(`${name}: ${String(change.from)} → ${String(change.to)}`);
    }
  }
  return lines;
}

// From/to days typed in the filter (yyyy-mm-dd, Vietnam time) as the
// instants the API filters on; "to" includes the whole day.
export function vietnamDayStart(day: string): string {
  return new Date(`${day}T00:00:00+07:00`).toISOString();
}

export function vietnamDayEnd(day: string): string {
  const start = new Date(`${day}T00:00:00+07:00`);
  return new Date(start.getTime() + 24 * 60 * 60 * 1000).toISOString();
}
