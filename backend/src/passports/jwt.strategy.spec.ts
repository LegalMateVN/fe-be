import { UnauthorizedException } from '@nestjs/common';
import { Role } from '../global/globalEnum';
import { KeycloakService } from '../modules/keycloak/keycloak.service';
import { User } from '../modules/user/entities/user.entity';
import { UserService } from '../modules/user/user.service';
import { SessionEndReason } from '../modules/user-session/entities/user-session.entity';
import { UserSessionService } from '../modules/user-session/user-session.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const keycloak = {
    issuer: () => 'http://kc/realms/legalmate',
    jwksUri: () => 'http://kc/realms/legalmate/certs',
    clientId: () => 'legalmate-backend',
  };
  let sessions: { endReason: jest.Mock };
  let strategy: JwtStrategy;

  beforeEach(() => {
    sessions = { endReason: jest.fn().mockResolvedValue(null) };
    const users = {
      findByKeycloakIdIncludingDeleted: jest.fn().mockResolvedValue(
        Object.assign(new User(), {
          id: 7,
          email: 'a@example.com',
          role: Role.USER,
          isActive: true,
          deletedAt: null,
        }),
      ),
    };
    strategy = new JwtStrategy(
      keycloak as unknown as KeycloakService,
      users as unknown as UserService,
      sessions as unknown as UserSessionService,
    );
  });

  const token = { sub: 'kc-7', azp: 'legalmate-backend', sid: 's-1' };

  it('lets an open session through', async () => {
    await expect(strategy.validate(token)).resolves.toMatchObject({
      id: 7,
      sessionId: 's-1',
    });
    expect(sessions.endReason).toHaveBeenCalledWith('s-1');
  });

  it('refuses a session replaced by a sign-in on another device, saying so', async () => {
    sessions.endReason.mockResolvedValue(SessionEndReason.REPLACED);

    const error = (await strategy
      .validate(token)
      .catch((e: unknown) => e)) as UnauthorizedException;

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect(error.getResponse()).toMatchObject({
      data: { reason: 'signedInElsewhere' },
    });
  });

  it('refuses a signed-out session at once', async () => {
    sessions.endReason.mockResolvedValue(SessionEndReason.LOGOUT);

    await expect(strategy.validate(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
