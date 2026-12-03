import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { Role } from '../../global/globalEnum';
import { KeycloakCodeError } from '../keycloak/keycloak.errors';
import { KeycloakService } from '../keycloak/keycloak.service';
import { MailService } from '../mail/mail.service';
import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { UserSessionService } from '../user-session/user-session.service';
import { AuthService } from './auth.service';
import { PasswordResetToken } from './entities/password-reset-token.entity';

// Sign in with Google (keycloak-auth.md, "Đăng nhập bằng Google"): what the
// backend does once Keycloak handed the browser a code.

function accessToken(claims: Record<string, string>): string {
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `header.${payload}.signature`;
}

const GOOGLE_TOKENS = {
  accessToken: accessToken({
    sub: 'kc-g',
    sid: 's-1',
    email: 'g@gmail.com',
    name: 'Trần Thị G',
  }),
  refreshToken: 'refresh-g',
  expiresIn: 900,
  refreshExpiresIn: 2592000,
};

function account(overrides: Partial<User> = {}): User {
  return Object.assign(new User(), {
    id: 9,
    name: 'Trần Thị G',
    email: 'g@gmail.com',
    phone: '0912345678',
    role: Role.USER,
    isActive: true,
    deletedAt: null,
    keycloakId: 'kc-g',
    password: null,
    ...overrides,
  });
}

describe('AuthService — Google', () => {
  let users: jest.Mocked<
    Pick<
      UserService,
      | 'findByKeycloakIdIncludingDeleted'
      | 'findByEmailWithPassword'
      | 'createFromGoogle'
      | 'withAvatarUrl'
    >
  >;
  let keycloak: jest.Mocked<
    Pick<
      KeycloakService,
      | 'codeGrant'
      | 'logout'
      | 'unlinkIdentityProvider'
      | 'isIdentityProviderEnabled'
      | 'authorizationEndpoint'
      | 'clientId'
    >
  >;
  let auth: AuthService;

  beforeEach(() => {
    users = {
      findByKeycloakIdIncludingDeleted: jest.fn().mockResolvedValue(null),
      findByEmailWithPassword: jest.fn().mockResolvedValue(null),
      createFromGoogle: jest.fn((keycloakId: string, email: string) =>
        Promise.resolve(account({ keycloakId, email, phone: null })),
      ),
      withAvatarUrl: jest.fn((user: User) => user),
    };
    keycloak = {
      codeGrant: jest.fn().mockResolvedValue(GOOGLE_TOKENS),
      logout: jest.fn().mockResolvedValue(undefined),
      unlinkIdentityProvider: jest.fn().mockResolvedValue(undefined),
      isIdentityProviderEnabled: jest.fn().mockResolvedValue(true),
      authorizationEndpoint: jest.fn(() => 'http://kc/realms/legalmate/auth'),
      clientId: jest.fn(() => 'legalmate-backend'),
    };
    auth = new AuthService(
      {} as ConfigService,
      users as unknown as UserService,
      keycloak as unknown as KeycloakService,
      {} as MailService,
      { start: jest.fn() } as unknown as UserSessionService,
      {} as Repository<PasswordResetToken>,
    );
  });

  const signIn = () => auth.googleSignIn('code', 'http://site/cb', 'verifier');

  async function signInError(): Promise<HttpException> {
    return (await signIn().catch((error: unknown) => error)) as HttpException;
  }

  describe('googleSignIn', () => {
    it('signs an account linked to the Google account in', async () => {
      users.findByKeycloakIdIncludingDeleted.mockResolvedValue(account());

      const result = await signIn();

      expect(keycloak.codeGrant).toHaveBeenCalledWith(
        'code',
        'http://site/cb',
        'verifier',
      );
      expect(users.findByKeycloakIdIncludingDeleted).toHaveBeenCalledWith(
        'kc-g',
      );
      expect(result).toMatchObject({
        access_token: GOOGLE_TOKENS.accessToken,
        refresh_token: 'refresh-g',
        user: { id: 9, email: 'g@gmail.com', role: Role.USER },
      });
      expect(keycloak.logout).not.toHaveBeenCalled();
    });

    it('turns a code Keycloak refused into a plain "try again"', async () => {
      keycloak.codeGrant.mockRejectedValue(
        new KeycloakCodeError('Code not valid'),
      );

      const error = await signInError();
      expect(error).toBeInstanceOf(BadRequestException);
      expect(error.message).toBe(
        'Đăng nhập bằng Google không thành công, vui lòng thử lại',
      );
    });

    it('makes a client account for a new Google account and signs it in', async () => {
      const result = await signIn();

      expect(users.createFromGoogle).toHaveBeenCalledWith(
        'kc-g',
        'g@gmail.com',
        'Trần Thị G',
      );
      expect(result).toMatchObject({
        refresh_token: 'refresh-g',
        user: { email: 'g@gmail.com', role: Role.USER, phone: null },
      });
      expect(keycloak.logout).not.toHaveBeenCalled();
    });

    it('ends the session when the email was taken in the meantime', async () => {
      users.createFromGoogle.mockRejectedValue(
        new ConflictException('Email đã được sử dụng'),
      );

      expect(await signInError()).toBeInstanceOf(ConflictException);
      expect(keycloak.logout).toHaveBeenCalledWith('refresh-g');
    });

    it("doesn't take over an account from before Keycloak", async () => {
      users.findByEmailWithPassword.mockResolvedValue(
        account({ keycloakId: null, password: 'bcrypt-hash' }),
      );

      const error = await signInError();
      expect(error).toBeInstanceOf(ConflictException);
      expect(error.message).toContain('đăng nhập bằng mật khẩu một lần');
      expect(users.createFromGoogle).not.toHaveBeenCalled();
      expect(keycloak.logout).toHaveBeenCalledWith('refresh-g');
    });

    it('says when the email belongs to an account waiting to be purged', async () => {
      users.findByEmailWithPassword.mockResolvedValue(
        account({ keycloakId: 'kc-old', deletedAt: new Date() }),
      );

      const error = await signInError();
      expect(error).toBeInstanceOf(ConflictException);
      expect(keycloak.logout).toHaveBeenCalledWith('refresh-g');
    });

    it.each([
      [account({ isActive: false })],
      [account({ deletedAt: new Date() })],
    ])(
      'refuses a locked or deleted account and ends the session (%#)',
      async (user) => {
        users.findByKeycloakIdIncludingDeleted.mockResolvedValue(user);

        expect(await signInError()).toBeInstanceOf(UnauthorizedException);
        expect(keycloak.logout).toHaveBeenCalledWith('refresh-g');
      },
    );

    it('sends a lawyer back to their own page and unlinks Google again', async () => {
      users.findByKeycloakIdIncludingDeleted.mockResolvedValue(
        account({ role: Role.LAWYER }),
      );

      const error = await signInError();
      expect(error).toBeInstanceOf(ForbiddenException);
      expect(error.getResponse()).toMatchObject({
        data: { accountRole: Role.LAWYER },
      });
      expect(keycloak.unlinkIdentityProvider).toHaveBeenCalledWith(
        'kc-g',
        'google',
      );
      expect(keycloak.logout).toHaveBeenCalledWith('refresh-g');
    });
  });

  describe('googleSignInConfig', () => {
    it('says where to start and whether Google is on, asking Keycloak once a minute', async () => {
      await expect(auth.googleSignInConfig()).resolves.toEqual({
        enabled: true,
        authorizationEndpoint: 'http://kc/realms/legalmate/auth',
        clientId: 'legalmate-backend',
      });
      await auth.googleSignInConfig();
      expect(keycloak.isIdentityProviderEnabled).toHaveBeenCalledTimes(1);
    });

    it('hides the button when Keycloak cannot say', async () => {
      keycloak.isIdentityProviderEnabled.mockRejectedValue(new Error('down'));

      await expect(auth.googleSignInConfig()).resolves.toMatchObject({
        enabled: false,
      });
    });
  });
});
