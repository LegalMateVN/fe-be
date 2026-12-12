import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Paginated, paginate, SortOrder } from 'src/common/pagination';
import { getRequestOrigin, RequestOrigin } from 'src/common/request-context';
import { EntityManager, Repository } from 'typeorm';
import { User } from '../user/entities/user.entity';
import {
  AuditLogActorResponse,
  AuditLogResponse,
  toAuditLogResponse,
} from './audit-log.mapper';
import { AuditLogQueryDto } from './dto/audit-log.dto';
import { AuditLog } from './entities/audit-log.entity';
import {
  AuditAction,
  AuditActorRole,
  AuditTargetType,
} from './enums/audit-log.enums';

// Who acted, as the row will say it forever.
export interface AuditActor {
  id: number | null;
  role: string;
  email: string | null;
  name: string | null;
}

// The cron, or PayOS reporting back.
export const SYSTEM_ACTOR: AuditActor = Object.freeze({
  id: null,
  role: AuditActorRole.SYSTEM,
  email: null,
  name: null,
});

export function toAuditActor(
  user: Pick<User, 'id' | 'role' | 'email' | 'name'>,
): AuditActor {
  return { id: user.id, role: user.role, email: user.email, name: user.name };
}

export interface AuditEntry {
  // A staff member's user id is looked up (role, email and name copied in);
  // SYSTEM_ACTOR for the cron and PayOS.
  actor: AuditActor | number;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: number | null;
  batchId?: number | null;
  data?: Record<string, unknown>;
  // Defaults to the HTTP request being served, if any
  // (common/request-context.ts).
  request?: RequestOrigin | null;
}

// The audit log (accountant-voucher.md § A3): who did what with the money,
// and when.
//
// record() takes the action's own EntityManager: the row commits with the
// action or not at all, so a money action can never succeed without its
// line in the log. Rows are never changed afterwards (migration 070's
// trigger refuses it).
@Injectable()
export class AuditLogService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly logs: Repository<AuditLog>,
  ) {}

  async record(manager: EntityManager, entry: AuditEntry): Promise<void> {
    const actor = await resolveActor(manager, entry.actor);
    // The system's rows say nothing about a request: PayOS's answer may
    // come back inside a staff member's call, or as PayOS's webhook.
    const origin =
      entry.request !== undefined
        ? entry.request
        : actor.role === (AuditActorRole.SYSTEM as string)
          ? null
          : getRequestOrigin();
    // save() on a new entity is a plain INSERT … RETURNING.
    await manager.save(
      manager.create(AuditLog, {
        actorId: actor.id,
        actorRole: actor.role,
        actorEmail: actor.email,
        actorName: actor.name,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        batchId: entry.batchId ?? null,
        data: withoutUndefined(entry.data ?? {}),
        ip: origin?.ip?.slice(0, 64) ?? null,
        userAgent: origin?.userAgent?.slice(0, 512) ?? null,
      }),
    );
  }

  async findAll(query: AuditLogQueryDto): Promise<Paginated<AuditLogResponse>> {
    const qb = this.logs
      .createQueryBuilder('log')
      .orderBy('log.createdAt', query.order ?? SortOrder.DESC)
      .addOrderBy('log.id', query.order ?? SortOrder.DESC);
    if (query.actorId) {
      qb.andWhere('log.actorId = :actorId', { actorId: query.actorId });
    }
    if (query.system === 'true') {
      qb.andWhere('log.actorRole = :system', {
        system: AuditActorRole.SYSTEM,
      });
    }
    if (query.action) {
      qb.andWhere('log.action = :action', { action: query.action });
    }
    if (query.targetType) {
      qb.andWhere('log.targetType = :targetType', {
        targetType: query.targetType,
      });
    }
    if (query.targetId) {
      qb.andWhere('log.targetId = :targetId', { targetId: query.targetId });
    }
    if (query.from) {
      qb.andWhere('log.createdAt >= :from', { from: new Date(query.from) });
    }
    if (query.to) {
      qb.andWhere('log.createdAt < :to', { to: new Date(query.to) });
    }
    const { items, meta } = await paginate(qb, query);
    return { items: items.map(toAuditLogResponse), meta };
  }

  // Everyone who has written to the log, most recent name first.
  async actors(): Promise<AuditLogActorResponse[]> {
    const rows: {
      id: number;
      role: string;
      email: string | null;
      name: string | null;
    }[] = await this.logs.query(`
      SELECT DISTINCT ON ("actorId") "actorId" AS "id", "actorRole" AS "role",
             "actorEmail" AS "email", "actorName" AS "name"
        FROM "AuditLogs"
       WHERE "actorId" IS NOT NULL
       ORDER BY "actorId", "createdAt" DESC
    `);
    return rows
      .map((row) => ({ ...row, id: Number(row.id) }))
      .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'vi'));
  }
}

async function resolveActor(
  manager: EntityManager,
  actor: AuditActor | number,
): Promise<AuditActor> {
  if (typeof actor !== 'number') return actor;
  const user = await manager.getRepository(User).findOne({
    where: { id: actor },
    select: ['id', 'role', 'email', 'name'],
    withDeleted: true,
  });
  // A missing user would be a bug in the caller; the row still names the id.
  return user
    ? toAuditActor(user)
    : { id: actor, role: 'unknown', email: null, name: null };
}

// jsonb drops undefined anyway; doing it here keeps the stored keys exact.
function withoutUndefined(
  data: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  );
}
