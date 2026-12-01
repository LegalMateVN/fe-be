import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { Role } from '../../global/globalEnum';
import {
  KeycloakLoginError,
  KeycloakSessionError,
} from '../keycloak/keycloak.errors';
import { KeycloakService } from '../keycloak/keycloak.service';
import { MailService } from '../mail/mail.service';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
import { PasswordResetToken } from './entities/password-reset-token.entity';

const TOKENS = {
  accessToken: 'access',
  refreshToken: 'refresh',
  expiresIn: 900,
  refreshExpiresIn: 2592000,
};

// What Keycloak hands back on a refresh: the backend reads "sub" out of it.
function accessTokenFor(sub: string): string {
  const payload = Buffer.from(JSON.stringify({ sub, sid: 's-1' })).toString(
    'base64url',
  );
  return `header.${payload}.signature`;
}

const REFRESHED = {
  ...TOKENS,
  accessToken: accessTokenFor('kc-7'),
  refreshToken: 'refresh-2',
};

function account(overrides: Partial<User> = {}): User {
  return Object.assign(new User(), {
    id: 7,
    name: 'Nguyễn Văn A',
    email: 'a@example.com',
    phone: '0912345678',
    role: Role.USER,
    isActive: true,
    deletedAt: null,
    keycloakId: 'kc-7',
    password: null,
    ...overrides,
  });
}

describe('AuthService', () => {
  let users: jest.Mocked<
    Pick<
      UserService,
      | 'findByEmailWithPassword'
      | 'carryOverToKeycloak'
      | 'withAvatarUrl'
      | 'findByEmail'
      | 'isEmailVerified'
      | 'sendVerificationEmail'
      | 'findByKeycloakIdIncludingDeleted'
      | 'setPassword'
      | 'endSessions'
    >
  >;
  let keycloak: jest.Mocked<
    Pick<KeycloakService, 'passwordGrant' | 'refreshGrant' | 'logout'>
  >;
  let resetTokens: { findOneBy: jest.Mock; save: jest.Mock };
  let auth: AuthService;

  beforeEach(() => {
    users = {
      findByEmailWithPassword: jest.fn(),
      carryOverToKeycloak: jest.fn(),
      withAvatarUrl: jest.fn((user: User) => user),
      findByEmail: jest.fn(),
      isEmailVerified: jest.fn(),
      sendVerificationEmail: jest.fn(),
      findByKeycloakIdIncludingDeleted: jest.fn(),
      setPassword: jest.fn().mockResolvedValue(undefined),
      endSessions: jest.fn().mockResolvedValue(undefined),
    };
    keycloak = {
      passwordGrant: jest.fn().mockResolvedValue(TOKENS),
      refreshGrant: jest.fn().mockResolvedValue(REFRESHED),
      logout: jest.fn().mockResolvedValue(undefined),
    };
    resetTokens = {
      findOneBy: jest.fn(),
      save: jest.fn((token: PasswordResetToken) => Promise.resolve(token)),
    };
    auth = new AuthService(
      {} as ConfigService,
      users as unknown as UserService,
      keycloak as unknown as KeycloakService,
      {} as MailService,
      resetTokens as unknown as Repository<PasswordResetToken>,
    );
  });

  async function loginError(portal?: Role): Promise<HttpException> {
    return (await auth
      .login('a@example.com', 'Password123@', portal)
      .catch((error: unknown) => error)) as HttpException;
  }

  describe('login', () => {
    it("returns Keycloak's access token and the account", async () => {
      users.findByEmailWithPassword.mockResolvedValue(account());

      const result = await auth.login('a@example.com', 'Password123@');

      expect(keycloak.passwordGrant).toHaveBeenCalledWith(
        'a@example.com',
        'Password123@',
      );
      expect(result).toMatchObject({
        access_token: 'access',
        expires_in: 900,
        refresh_token: 'refresh',
        refresh_expires_in: 2592000,
      });
      expect(result.user).toMatchObject({ id: 7, role: Role.USER });
      expect(result.user).not.toHaveProperty('password');
      expect(keycloak.logout).not.toHaveBeenCalled();
    });

    it('refuses an unknown email without asking Keycloak', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);

      expect(await loginError()).toBeInstanceOf(UnauthorizedException);
      expect(keycloak.passwordGrant).not.toHaveBeenCalled();
    });

    it('carries an account from before Keycloak over, then signs it in', async () => {
      const legacy = account({ keycloakId: null, password: 'hash' });
      users.findByEmailWithPassword.mockResolvedValue(legacy);
      users.carryOverToKeycloak.mockResolvedValue(true);

      await auth.login('a@example.com', 'Password123@');

      expect(users.carryOverToKeycloak).toHaveBeenCalledWith(
        legacy,
        'Password123@',
      );
      expect(keycloak.passwordGrant).toHaveBeenCalled();
    });

    it("refuses an old account whose hash doesn't match", async () => {
      users.findByEmailWithPassword.mockResolvedValue(
        account({ keycloakId: null, password: 'hash' }),
      );
      users.carryOverToKeycloak.mockResolvedValue(false);

      expect(await loginError()).toBeInstanceOf(UnauthorizedException);
      expect(keycloak.passwordGrant).not.toHaveBeenCalled();
    });

    it('refuses a wrong password', async () => {
      users.findByEmailWithPassword.mockResolvedValue(account());
      keycloak.passwordGrant.mockRejectedValue(
        new KeycloakLoginError('invalidCredentials'),
      );

      const error = await loginError();
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(error.message).toContain('mật khẩu');
    });

    it('says the email is not confirmed, with a reason the page can act on', async () => {
      users.findByEmailWithPassword.mockResolvedValue(account());
      keycloak.passwordGrant.mockRejectedValue(
        new KeycloakLoginError('emailNotVerified'),
      );

      const error = await loginError();
      expect(error).toBeInstanceOf(ForbiddenException);
      expect(error.getResponse()).toMatchObject({
        data: { reason: 'emailNotVerified' },
        message: 'auth.emailNotVerified',
      });
    });

    it('tells a deleted account so before its unconfirmed email', async () => {
      users.findByEmailWithPassword.mockResolvedValue(
        account({ deletedAt: new Date() }),
      );
      keycloak.passwordGrant.mockRejectedValue(
        new KeycloakLoginError('emailNotVerified'),
      );

      const error = await loginError();
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(error.message).toContain('xoá');
    });

    it.each([
      ['deleted', { deletedAt: new Date() }, 'xoá'],
      ['locked', { isActive: false }, 'khóa'],
    ])(
      'ends the Keycloak session of a %s account',
      async (_, overrides, words) => {
        users.findByEmailWithPassword.mockResolvedValue(account(overrides));

        const error = await loginError();
        expect(error).toBeInstanceOf(UnauthorizedException);
        expect(error.message).toContain(words);
        expect(keycloak.logout).toHaveBeenCalledWith('refresh');
      },
    );

    it('sends an account to its own sign-in page and ends the session', async () => {
      users.findByEmailWithPassword.mockResolvedValue(
        account({ role: Role.LAWYER }),
      );

      const error = await loginError(Role.USER);
      expect(error).toBeInstanceOf(ForbiddenException);
      expect(error.getResponse()).toMatchObject({
        data: { accountRole: Role.LAWYER },
      });
      expect(keycloak.logout).toHaveBeenCalledWith('refresh');
    });
  });

  describe('refresh', () => {
    async function refreshError(): Promise<HttpException> {
      return (await auth
        .refresh('refresh-1')
        .catch((error: unknown) => error)) as HttpException;
    }

    it('returns new tokens and the account, looked up again', async () => {
      users.findByKeycloakIdIncludingDeleted.mockResolvedValue(account());

      const result = await auth.refresh('refresh-1');

      expect(keycloak.refreshGrant).toHaveBeenCalledWith('refresh-1');
      expect(users.findByKeycloakIdIncludingDeleted).toHaveBeenCalledWith(
        'kc-7',
      );
      expect(result).toMatchObject({
        access_token: REFRESHED.accessToken,
        refresh_token: 'refresh-2',
        expires_in: 900,
        user: { id: 7, role: Role.USER },
      });
      expect(keycloak.logout).not.toHaveBeenCalled();
    });

    it('asks to sign in again once the session has ended', async () => {
      keycloak.refreshGrant.mockRejectedValue(
        new KeycloakSessionError('Session not active'),
      );

      const error = await refreshError();
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(error.message).toContain('hết hạn');
      expect(users.findByKeycloakIdIncludingDeleted).not.toHaveBeenCalled();
    });

    it.each([
      ['locked', { isActive: false }, 'khóa'],
      ['deleted', { deletedAt: new Date() }, 'xoá'],
    ])(
      'refuses an account %s since sign-in and ends its session',
      async (_, overrides, words) => {
        users.findByKeycloakIdIncludingDeleted.mockResolvedValue(
          account(overrides),
        );

        const error = await refreshError();
        expect(error).toBeInstanceOf(UnauthorizedException);
        expect(error.message).toContain(words);
        expect(keycloak.logout).toHaveBeenCalledWith('refresh-2');
      },
    );

    it('refuses a token whose account is gone from the table', async () => {
      users.findByKeycloakIdIncludingDeleted.mockResolvedValue(null);

      expect(await refreshError()).toBeInstanceOf(UnauthorizedException);
      expect(keycloak.logout).toHaveBeenCalledWith('refresh-2');
    });
  });

  describe('logout', () => {
    it('ends the Keycloak session of the refresh token', async () => {
      await auth.logout('refresh-1');

      expect(keycloak.logout).toHaveBeenCalledWith('refresh-1');
    });

    it('still succeeds when Keycloak cannot be reached', async () => {
      keycloak.logout.mockRejectedValue(new Error('down'));

      await expect(auth.logout('refresh-1')).resolves.toBeUndefined();
    });
  });

  describe('resetPassword', () => {
    it('signs the account out on every device', async () => {
      resetTokens.findOneBy.mockResolvedValue(
        Object.assign(new PasswordResetToken(), {
          userId: 7,
          usedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
        }),
      );

      await auth.resetPassword('raw-token', 'NewPassword1@');

      expect(users.setPassword).toHaveBeenCalledWith(7, 'NewPassword1@');
      expect(users.endSessions).toHaveBeenCalledWith(7);
    });
  });

  describe('resendVerification', () => {
    it('sends the mail again to an account still waiting', async () => {
      const waiting = account();
      users.findByEmail.mockResolvedValue(waiting);
      users.isEmailVerified.mockResolvedValue(false);

      await auth.resendVerification('a@example.com');

      expect(users.sendVerificationEmail).toHaveBeenCalledWith(waiting);
    });

    it('stays quiet for a confirmed or unknown email', async () => {
      users.findByEmail.mockResolvedValueOnce(account());
      users.isEmailVerified.mockResolvedValueOnce(true);
      await auth.resendVerification('a@example.com');

      users.findByEmail.mockResolvedValueOnce(null);
      await auth.resendVerification('b@example.com');

      expect(users.sendVerificationEmail).not.toHaveBeenCalled();
    });

    it('allows one request a minute per email', async () => {
      users.findByEmail.mockResolvedValue(null);
      await auth.resendVerification('a@example.com');

      const error = (await auth
        .resendVerification('A@example.com ')
        .catch((e: unknown) => e)) as HttpException;
      expect(error.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    });
  });
});
