import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not, Repository } from 'typeorm';
import { KeycloakService } from '../keycloak/keycloak.service';
import { isUniqueViolation } from '../lawyer/lawyer.mapper';
import { PushToken } from '../push/entities/push-token.entity';
import {
  SessionEndReason,
  SessionKind,
  UserSession,
} from './entities/user-session.entity';

const OPEN_SESSION_INDEX = 'UQ_UserSessions_open';
// Two sign-ins of the same kind at the same moment: the one that loses the
// race on the partial unique index tries again, and replaces the winner.
const START_ATTEMPTS = 3;

// One session per kind of device and account (keycloak-auth.md, "Một phiên
// cho mỗi loại thiết bị"). The rows decide; ending the Keycloak session of
// a replaced device is best effort on top, since the JwtStrategy and
// /auth/refresh both refuse a session whose row has ended.
@Injectable()
export class UserSessionService {
  private readonly logger = new Logger(UserSessionService.name);

  constructor(
    @InjectRepository(UserSession)
    private readonly sessions: Repository<UserSession>,
    @InjectRepository(PushToken)
    private readonly pushTokens: Repository<PushToken>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly keycloakService: KeycloakService,
  ) {}

  // A sign-in on the web app or the mobile app: the account's open session
  // of the same kind ends, and so do its Keycloak session and the push to
  // its phone.
  async start(
    userId: number,
    sessionId: string,
    kind: SessionKind,
  ): Promise<void> {
    const replaced = await this.replace(userId, sessionId, kind);
    if (replaced.length === 0) return;

    await this.pushTokens.delete({ sessionId: In(replaced) });
    for (const id of replaced) {
      await this.keycloakService.endSession(id).catch((error) => {
        this.logger.warn(`Failed to end replaced session ${id}: ${error}`);
      });
    }
  }

  // Why the session ended, or null while it is open — and for a session
  // without a row (opened before this table, or by a script), which is
  // never limited.
  async endReason(sessionId: string): Promise<SessionEndReason | null> {
    const row = await this.sessions.findOne({
      where: { sessionId },
      select: { endedAt: true, endedReason: true },
    });
    return row?.endedAt ? row.endedReason : null;
  }

  async end(sessionId: string, reason: SessionEndReason): Promise<void> {
    await this.sessions.update(
      { sessionId, endedAt: IsNull() },
      { endedAt: new Date(), endedReason: reason },
    );
  }

  // Every open session of the account, or all but `keepSessionId`.
  async endAll(
    userId: number,
    reason: SessionEndReason,
    keepSessionId?: string,
  ): Promise<void> {
    await this.sessions.update(
      {
        userId,
        endedAt: IsNull(),
        ...(keepSessionId ? { sessionId: Not(keepSessionId) } : {}),
      },
      { endedAt: new Date(), endedReason: reason },
    );
  }

  // Ends the open row of this kind and adds the new one in one transaction;
  // returns the sessions it ended.
  private async replace(
    userId: number,
    sessionId: string,
    kind: SessionKind,
  ): Promise<string[]> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.dataSource.transaction(async (manager) => {
          const ended = await manager
            .createQueryBuilder()
            .update(UserSession)
            .set({
              endedAt: () => 'now()',
              endedReason: SessionEndReason.REPLACED,
            })
            .where('"userId" = :userId', { userId })
            .andWhere('kind = :kind', { kind })
            .andWhere('"endedAt" IS NULL')
            .returning(['sessionId'])
            .execute();
          await manager.insert(UserSession, { userId, sessionId, kind });
          return (ended.raw as { sessionId: string }[]).map(
            (row) => row.sessionId,
          );
        });
      } catch (error) {
        if (
          attempt >= START_ATTEMPTS ||
          !isUniqueViolation(error, OPEN_SESSION_INDEX)
        ) {
          throw error;
        }
      }
    }
  }
}
