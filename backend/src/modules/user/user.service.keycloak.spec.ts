import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { DataSource, Repository } from 'typeorm';
import { Role } from '../../global/globalEnum';
import { runWithLocale } from '../../i18n/locale-context';
import {
  KeycloakConflictError,
  KeycloakLoginError,
} from '../keycloak/keycloak.errors';
import { KeycloakService } from '../keycloak/keycloak.service';
import { MinioService } from '../minio/minio.service';
import { WalletService } from '../wallet/wallet.service';
import { AccountDeletionCancellations } from './account-deletion.cancellations.service';
import { AccountDeletionGuard } from './account-deletion.guard.service';
import { User } from './entities/user.entity';
import { UserService } from './user.service';

// The parts of UserService that talk to Keycloak (keycloak-auth.md).

const SIGN_UP = {
  name: 'Nguyễn Văn A',
  email: 'a@example.com',
  phone: '0912345678',
  password: 'Password123@',
  dateOfBirth: '2000-01-01',
};

const SIX_MINUTES_AGO = () => Date.now() - 6 * 60 * 1000;

describe('UserService and Keycloak', () => {
  let repository: {
    findOne: jest.Mock;
    findOneBy: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
    exists: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let keycloak: jest.Mocked<
    Pick<
      KeycloakService,
      | 'createUser'
      | 'deleteUser'
      | 'findUserByEmail'
      | 'setPassword'
      | 'markEmailVerified'
      | 'passwordGrant'
      | 'logout'
      | 'sendVerifyEmail'
      | 'endAllSessions'
      | 'endOtherSessions'
    >
  >;
  let service: UserService;
  let storedUser: User | null;

  beforeEach(() => {
    storedUser = null;
    repository = {
      findOne: jest.fn().mockResolvedValue(null),
      // endSessions
      findOneBy: jest.fn(() => Promise.resolve(storedUser)),
      create: jest.fn((fields: Partial<User>) => ({ ...fields })),
      save: jest.fn((user: User) => Promise.resolve({ ...user, id: 7 })),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      exists: jest.fn().mockResolvedValue(false),
      // findByIdWithPassword
      createQueryBuilder: jest.fn(() => ({
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn(() => Promise.resolve(storedUser)),
      })),
    };
    keycloak = {
      createUser: jest.fn().mockResolvedValue('kc-new'),
      deleteUser: jest.fn().mockResolvedValue(undefined),
      findUserByEmail: jest.fn(),
      setPassword: jest.fn().mockResolvedValue(undefined),
      markEmailVerified: jest.fn().mockResolvedValue(undefined),
      passwordGrant: jest.fn(),
      logout: jest.fn().mockResolvedValue(undefined),
      sendVerifyEmail: jest.fn().mockResolvedValue(undefined),
      endAllSessions: jest.fn().mockResolvedValue(undefined),
      endOtherSessions: jest.fn().mockResolvedValue(undefined),
    };
    service = new UserService(
      repository as unknown as Repository<User>,
      {} as MinioService,
      {
        get: (key: string) =>
          key === 'FRONTEND_URL' ? 'http://localhost:3001' : undefined,
        getOrThrow: () => 'http://localhost:3000',
      } as unknown as ConfigService,
      {} as AccountDeletionGuard,
      {} as AccountDeletionCancellations,
      {} as WalletService,
      keycloak as unknown as KeycloakService,
      {} as DataSource,
    );
  });

  describe('createWithRole', () => {
    it('puts the password in Keycloak, unverified, and only its id in the row', async () => {
      const user = await runWithLocale('en', () =>
        service.createWithRole({ ...SIGN_UP }, Role.LAWYER),
      );

      expect(keycloak.createUser).toHaveBeenCalledWith({
        email: 'a@example.com',
        name: 'Nguyễn Văn A',
        password: 'Password123@',
        emailVerified: false,
        locale: 'en',
      });
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          keycloakId: 'kc-new',
          password: null,
          role: Role.LAWYER,
        }),
      );
      expect(user).not.toHaveProperty('password');
    });

    it('removes the Keycloak user again when the row cannot be saved', async () => {
      repository.save.mockRejectedValueOnce(new Error('db down'));

      await expect(
        service.createWithRole({ ...SIGN_UP }, Role.USER),
      ).rejects.toThrow('db down');
      expect(keycloak.deleteUser).toHaveBeenCalledWith('kc-new');
    });

    it('treats a recent Keycloak user with the email as a sign-up in flight', async () => {
      keycloak.createUser.mockRejectedValueOnce(new KeycloakConflictError());
      keycloak.findUserByEmail.mockResolvedValue({
        id: 'kc-other',
        createdTimestamp: Date.now(),
      });

      await expect(
        service.createWithRole({ ...SIGN_UP }, Role.USER),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(keycloak.deleteUser).not.toHaveBeenCalled();
    });

    it('replaces an old Keycloak user no row points at', async () => {
      keycloak.createUser
        .mockRejectedValueOnce(new KeycloakConflictError())
        .mockResolvedValueOnce('kc-fresh');
      keycloak.findUserByEmail.mockResolvedValue({
        id: 'kc-orphan',
        createdTimestamp: SIX_MINUTES_AGO(),
      });

      await service.createWithRole({ ...SIGN_UP }, Role.USER);

      expect(keycloak.deleteUser).toHaveBeenCalledWith('kc-orphan');
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ keycloakId: 'kc-fresh' }),
      );
    });

    it('never replaces a Keycloak user a row points at', async () => {
      keycloak.createUser.mockRejectedValueOnce(new KeycloakConflictError());
      keycloak.findUserByEmail.mockResolvedValue({
        id: 'kc-taken',
        createdTimestamp: SIX_MINUTES_AGO(),
      });
      repository.exists.mockResolvedValue(true);

      await expect(
        service.createWithRole({ ...SIGN_UP }, Role.USER),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(keycloak.deleteUser).not.toHaveBeenCalled();
    });
  });

  describe('carryOverToKeycloak', () => {
    async function legacy(): Promise<User> {
      return Object.assign(new User(), {
        id: 3,
        name: 'Cũ',
        email: 'old@example.com',
        keycloakId: null,
        password: await bcrypt.hash('OldPassword1@', 4),
      });
    }

    it("leaves an account alone when the password doesn't match its hash", async () => {
      await expect(
        service.carryOverToKeycloak(await legacy(), 'wrong'),
      ).resolves.toBe(false);
      expect(keycloak.createUser).not.toHaveBeenCalled();
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('creates a verified Keycloak user and drops the hash', async () => {
      const user = await legacy();

      await expect(
        service.carryOverToKeycloak(user, 'OldPassword1@'),
      ).resolves.toBe(true);

      expect(keycloak.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'old@example.com',
          password: 'OldPassword1@',
          emailVerified: true,
        }),
      );
      expect(repository.update).toHaveBeenCalledWith(3, {
        keycloakId: 'kc-new',
        password: null,
      });
      expect(user.keycloakId).toBe('kc-new');
    });

    it('takes over a Keycloak user left from an earlier attempt', async () => {
      keycloak.createUser.mockRejectedValueOnce(new KeycloakConflictError());
      keycloak.findUserByEmail.mockResolvedValue({
        id: 'kc-earlier',
        createdTimestamp: 0,
      });

      await service.carryOverToKeycloak(await legacy(), 'OldPassword1@');

      expect(keycloak.setPassword).toHaveBeenCalledWith(
        'kc-earlier',
        'OldPassword1@',
      );
      expect(keycloak.markEmailVerified).toHaveBeenCalledWith('kc-earlier');
      expect(repository.update).toHaveBeenCalledWith(3, {
        keycloakId: 'kc-earlier',
        password: null,
      });
    });
  });

  describe('passwords', () => {
    beforeEach(() => {
      storedUser = Object.assign(new User(), {
        id: 7,
        email: 'a@example.com',
        keycloakId: 'kc-7',
        password: null,
      });
    });

    it('checks the current password by signing in, and ends that session', async () => {
      keycloak.passwordGrant.mockResolvedValue({
        accessToken: 'a',
        refreshToken: 'r',
        expiresIn: 1,
        refreshExpiresIn: 1,
      });

      await expect(
        service.changePassword(7, {
          currentPassword: 'Password123@',
          newPassword: 'NewPassword1@',
        }),
      ).resolves.toEqual({ type: 'SUCCESS' });
      expect(keycloak.logout).toHaveBeenCalledWith('r');
      expect(keycloak.setPassword).toHaveBeenCalledWith(
        'kc-7',
        'NewPassword1@',
      );
    });

    it('signs the other devices out and keeps the one making the change', async () => {
      keycloak.passwordGrant.mockResolvedValue({
        accessToken: 'a',
        refreshToken: 'r',
        expiresIn: 1,
        refreshExpiresIn: 1,
      });

      await service.changePassword(
        7,
        { currentPassword: 'Password123@', newPassword: 'NewPassword1@' },
        'sid-current',
      );

      expect(keycloak.endOtherSessions).toHaveBeenCalledWith(
        'kc-7',
        'sid-current',
      );
      expect(keycloak.endAllSessions).not.toHaveBeenCalled();
    });

    it('keeps the new password when Keycloak fails to end the sessions', async () => {
      keycloak.endAllSessions.mockRejectedValue(new Error('down'));

      await expect(service.endSessions(7)).resolves.toBeUndefined();
      expect(keycloak.endAllSessions).toHaveBeenCalledWith('kc-7');
    });

    it('refuses a wrong current password', async () => {
      keycloak.passwordGrant.mockRejectedValue(
        new KeycloakLoginError('invalidCredentials'),
      );

      await expect(
        service.changePassword(7, {
          currentPassword: 'nope',
          newPassword: 'NewPassword1@',
        }),
      ).resolves.toEqual({ type: 'INVALID_CURRENT_PASSWORD' });
      expect(keycloak.setPassword).not.toHaveBeenCalled();
      expect(keycloak.endOtherSessions).not.toHaveBeenCalled();
    });

    it('treats a reset as proof of owning the email', async () => {
      await service.setPassword(7, 'NewPassword1@');

      expect(keycloak.setPassword).toHaveBeenCalledWith(
        'kc-7',
        'NewPassword1@',
      );
      expect(keycloak.markEmailVerified).toHaveBeenCalledWith('kc-7');
    });
  });

  it('sends the verification mail back to the sign-in page of the role', async () => {
    await service.sendVerificationEmail({
      keycloakId: 'kc-7',
      role: Role.LAWYER,
    });

    expect(keycloak.sendVerifyEmail).toHaveBeenCalledWith(
      'kc-7',
      'http://localhost:3001/lawyer/login?verified=1',
    );
  });
});
