// The audit log (accountant-voucher.md § A3): who did what with the money.
// Mirrors backend/src/modules/audit-log.

export type AuditTargetType =
  | "wallet"
  | "user"
  | "report"
  | "platform_settings"
  | "withdrawal"
  | "payout_batch"
  | "promotion_fund"
  | "promotion_funding"
  | "voucher_campaign";

export type AuditActorRole = "admin" | "accountant" | "system";

export interface AuditLogEntry {
  id: number;
  createdAt: string;
  actor: {
    id: number | null;
    role: AuditActorRole | string;
    email: string | null;
    name: string | null;
  };
  action: string;
  targetType: AuditTargetType | string;
  targetId: number | null;
  batchId: number | null;
  data: Record<string, unknown>;
  ip: string | null;
  userAgent: string | null;
}

export interface AuditLogActor {
  id: number;
  role: string;
  email: string | null;
  name: string | null;
}

export interface AuditLogQuery {
  actorId?: number;
  system?: "true";
  action?: string;
  targetType?: AuditTargetType;
  targetId?: number;
  from?: string;
  to?: string;
  order?: "ASC" | "DESC";
}
