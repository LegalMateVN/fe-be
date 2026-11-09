import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { Role } from '../../global/globalEnum';
import { KeycloakLoginError } from '../keycloak/keycloak.errors';
import { KeycloakService } from '../keycloak/keycloak.service';
import { MailService } from '../mail/mail.service';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
import { PasswordResetToken } from './entities/password-reset-token.entity';

const TOKENS = {
  accessToken: 'access',
  refreshToken: 'refresh',
  expiresIn: 86400,
  refreshExpiresIn: 86400,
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
    >
  >;
  let keycloak: jest.Mocked<Pick<KeycloakService, 'passwordGrant' | 'logout'>>;
  let auth: AuthService;

  beforeEach(() => {
    users = {
      findByEmailWithPassword: jest.fn(),
      carryOverToKeycloak: jest.fn(),
      withAvatarUrl: jest.fn((user: User) => user),
      findByEmail: jest.fn(),
      isEmailVerified: jest.fn(),
      sendVerificationEmail: jest.fn(),
    };
    keycloak = {
      passwordGrant: jest.fn().mockResolvedValue(TOKENS),
      logout: jest.fn().mockResolvedValue(undefined),
    };
    auth = new AuthService(
      {} as ConfigService,
      users as unknown as UserService,
      keycloak as unknown as KeycloakService,
      {} as MailService,
      {} as Repository<PasswordResetToken>,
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
      expect(result.access_token).toBe('access');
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
