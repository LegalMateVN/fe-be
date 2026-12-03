import { DataSource, In, Not, QueryFailedError, Repository } from 'typeorm';
import { KeycloakService } from '../keycloak/keycloak.service';
import { PushToken } from '../push/entities/push-token.entity';
import {
  SessionEndReason,
  SessionKind,
  UserSession,
} from './entities/user-session.entity';
import { UserSessionService } from './user-session.service';

// The transaction of start(): the UPDATE … RETURNING of the open session of
// that kind, then the INSERT of the new one.
function fakeManager(endedIds: string[], insert: jest.Mock) {
  const builder = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    returning: jest.fn().mockReturnThis(),
    execute: jest
      .fn()
      .mockResolvedValue({ raw: endedIds.map((sessionId) => ({ sessionId })) }),
  };
  return { manager: { createQueryBuilder: () => builder, insert }, builder };
}

function openSessionTaken(): QueryFailedError {
  const error = new QueryFailedError('INSERT', [], new Error('duplicate'));
  Object.assign(error, {
    driverError: { code: '23505', constraint: 'UQ_UserSessions_open' },
  });
  return error;
}

describe('UserSessionService', () => {
  let sessions: { findOne: jest.Mock; update: jest.Mock };
  let pushTokens: { delete: jest.Mock };
  let keycloak: { endSession: jest.Mock };
  let insert: jest.Mock;
  let transaction: jest.Mock;
  let service: UserSessionService;

  function build(endedIds: string[]) {
    const { manager, builder } = fakeManager(endedIds, insert);
    transaction.mockImplementation(
      (work: (m: typeof manager) => Promise<unknown>) => work(manager),
    );
    return builder;
  }

  beforeEach(() => {
    sessions = { findOne: jest.fn(), update: jest.fn() };
    pushTokens = { delete: jest.fn().mockResolvedValue(undefined) };
    keycloak = { endSession: jest.fn().mockResolvedValue(undefined) };
    insert = jest.fn().mockResolvedValue(undefined);
    transaction = jest.fn();
    service = new UserSessionService(
      sessions as unknown as Repository<UserSession>,
      pushTokens as unknown as Repository<PushToken>,
      { transaction } as unknown as DataSource,
      keycloak as unknown as KeycloakService,
    );
  });

  describe('start', () => {
    it('ends the open session of the same kind, its Keycloak session and its push', async () => {
      const builder = build(['old-sid']);

      await service.start(7, 'new-sid', SessionKind.APP);

      expect(builder.set).toHaveBeenCalledWith(
        expect.objectContaining({ endedReason: SessionEndReason.REPLACED }),
      );
      expect(builder.andWhere).toHaveBeenCalledWith('kind = :kind', {
        kind: SessionKind.APP,
      });
      expect(insert).toHaveBeenCalledWith(UserSession, {
        userId: 7,
        sessionId: 'new-sid',
        kind: SessionKind.APP,
      });
      expect(pushTokens.delete).toHaveBeenCalledWith({
        sessionId: In(['old-sid']),
      });
      expect(keycloak.endSession).toHaveBeenCalledWith('old-sid');
    });

    it('touches nothing else for the first session of its kind', async () => {
      build([]);

      await service.start(7, 'new-sid', SessionKind.WEB);

      expect(insert).toHaveBeenCalled();
      expect(pushTokens.delete).not.toHaveBeenCalled();
      expect(keycloak.endSession).not.toHaveBeenCalled();
    });

    it('still counts as replaced when Keycloak cannot end the old session', async () => {
      build(['old-sid']);
      keycloak.endSession.mockRejectedValue(new Error('down'));

      await expect(
        service.start(7, 'new-sid', SessionKind.WEB),
      ).resolves.toBeUndefined();
    });

    it('tries again when another sign-in of that kind won the race', async () => {
      build(['racing-sid']);
      insert
        .mockRejectedValueOnce(openSessionTaken())
        .mockResolvedValueOnce(undefined);

      await service.start(7, 'new-sid', SessionKind.WEB);

      expect(transaction).toHaveBeenCalledTimes(2);
      expect(keycloak.endSession).toHaveBeenCalledWith('racing-sid');
    });

    it('gives up after a few lost races', async () => {
      build([]);
      insert.mockRejectedValue(openSessionTaken());

      await expect(
        service.start(7, 'new-sid', SessionKind.WEB),
      ).rejects.toBeInstanceOf(QueryFailedError);
      expect(transaction).toHaveBeenCalledTimes(3);
    });
  });

  describe('endReason', () => {
    it('is null while the session is open, or when it has no row', async () => {
      sessions.findOne.mockResolvedValueOnce({
        endedAt: null,
        endedReason: null,
      });
      expect(await service.endReason('open')).toBeNull();

      sessions.findOne.mockResolvedValueOnce(null);
      expect(await service.endReason('script')).toBeNull();
    });

    it('says why an ended session ended', async () => {
      sessions.findOne.mockResolvedValue({
        endedAt: new Date(),
        endedReason: SessionEndReason.REPLACED,
      });

      expect(await service.endReason('old')).toBe(SessionEndReason.REPLACED);
    });
  });

  it('ends every open session but the one kept', async () => {
    await service.endAll(7, SessionEndReason.PASSWORD, 'keep');

    const [where, changes] = sessions.update.mock.calls[0] as [
      Record<string, unknown>,
      Record<string, unknown>,
    ];
    expect(where).toMatchObject({ userId: 7, sessionId: Not('keep') });
    expect(changes).toMatchObject({ endedReason: SessionEndReason.PASSWORD });
  });
});
