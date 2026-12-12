import { AuditLog } from './entities/audit-log.entity';

export interface AuditLogResponse {
  id: number;
  createdAt: Date;
  actor: {
    id: number | null;
    role: string;
    email: string | null;
    name: string | null;
  };
  action: string;
  targetType: string;
  targetId: number | null;
  batchId: number | null;
  data: Record<string, unknown>;
  ip: string | null;
  userAgent: string | null;
}

// Someone who has written to the log, for the page's "Người thực hiện"
// filter.
export interface AuditLogActorResponse {
  id: number;
  role: string;
  email: string | null;
  name: string | null;
}

export function toAuditLogResponse(row: AuditLog): AuditLogResponse {
  return {
    id: Number(row.id),
    createdAt: row.createdAt,
    actor: {
      id: row.actorId,
      role: row.actorRole,
      email: row.actorEmail,
      name: row.actorName,
    },
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    batchId: row.batchId,
    data: row.data ?? {},
    ip: row.ip,
    userAgent: row.userAgent,
  };
}
