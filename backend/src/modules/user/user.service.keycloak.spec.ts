import { BadRequestException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { DataSource, Repository } from 'typeorm';
import { AuditLogService } from '../audit-log/audit-log.service';
import { Role } from '../../global/globalEnum';
import { runWithLocale } from '../../i18n/locale-context';
import {
  KeycloakConflictError,
  KeycloakLoginError,
} from '../keycloak/keycloak.errors';
import { KeycloakService } from '../keycloak/keycloak.service';
import { MinioService } from '../minio/minio.service';
import { WalletService } from '../wallet/wallet.service';
import { AccountDeletionCodeService } from './account-deletion-code.service';
import { AccountDeletionCancellations } from './account-deletion.cancellations.service';
import { DeletionReason } from './enums/deletion-reason.enum';
import { AccountDeletionGuard } from './account-deletion.guard.service';
import { SessionEndReason } from '../user-session/entities/user-session.entity';
import { UserSessionService } from '../user-session/user-session.service';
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
    findOneByOrFail: jest.Mock;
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
      | 'hasPassword'
      | 'linkedIdentityProviders'
      | 'unlinkIdentityProvider'
    >
  >;
  let deletionCodes: jest.Mocked<
    Pick<AccountDeletionCodeService, 'issue' | 'consume' | 'giveBack'>
  >;
  let deletionGuard: { assertDeletable: jest.Mock };
  let sessions: { endAll: jest.Mock };
  let service: UserService;
  let storedUser: User | null;

  beforeEach(() => {
    storedUser = null;
    sessions = { endAll: jest.fn().mockResolvedValue(undefined) };
    repository = {
      findOne: jest.fn().mockResolvedValue(null),
      // endSessions
      findOneBy: jest.fn(() => Promise.resolve(storedUser)),
      create: jest.fn((fields: Partial<User>) => ({ ...fields })),
      save: jest.fn((user: User) => Promise.resolve({ ...user, id: 7 })),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      exists: jest.fn().mockResolvedValue(false),
      findOneByOrFail: jest.fn(() => Promise.resolve(storedUser)),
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
      hasPassword: jest.fn().mockResolvedValue(true),
      linkedIdentityProviders: jest.fn().mockResolvedValue([]),
      unlinkIdentityProvider: jest.fn().mockResolvedValue(undefined),
    };
    deletionCodes = {
      issue: jest.fn().mockResolvedValue({
        sentTo: 'g***@gmail.com',
        expiresAt: new Date(),
      }),
      consume: jest.fn().mockResolvedValue(undefined),
      giveBack: jest.fn().mockResolvedValue(undefined),
    };
    deletionGuard = { assertDeletable: jest.fn().mockResolvedValue(undefined) };
    service = new UserService(
      repository as unknown as Repository<User>,
      {} as MinioService,
      {
        get: (key: string) =>
          key === 'FRONTEND_URL' ? 'http://localhost:3001' : undefined,
        getOrThrow: () => 'http://localhost:3000',
      } as unknown as ConfigService,
      deletionGuard as unknown as AccountDeletionGuard,
      {} as AccountDeletionCancellations,
      {} as WalletService,
      keycloak as unknown as KeycloakService,
      {} as DataSource,
      deletionCodes as unknown as AccountDeletionCodeService,
      sessions as unknown as UserSessionService,
      {} as AuditLogService,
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
      expect(sessions.endAll).toHaveBeenCalledWith(
        7,
        SessionEndReason.PASSWORD,
        'sid-current',
      );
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

  it('marks the link of a mail asked for in the app', async () => {
    await service.sendVerificationEmail(
      { keycloakId: 'kc-7', role: Role.USER },
      true,
    );

    expect(keycloak.sendVerifyEmail).toHaveBeenCalledWith(
      'kc-7',
      'http://localhost:3001/login?verified=1&app=1',
    );
  });

  describe('accounts made through Google', () => {
    const googleUser = () =>
      Object.assign(new User(), {
        id: 9,
        email: 'g@gmail.com',
        role: Role.USER,
        keycloakId: 'kc-g',
        password: null,
      });

    it('creates a client account with only what Google gives, agreed to the terms', async () => {
      await service.createFromGoogle('kc-g', 'g@gmail.com', ' Trần Thị G ');

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'g@gmail.com',
          name: 'Trần Thị G',
          phone: null,
          dateOfBirth: null,
          keycloakId: 'kc-g',
          password: null,
          role: Role.USER,
          termsAcceptedAt: expect.any(Date) as Date,
          termsVersion: expect.any(String) as string,
        }),
      );
      expect(keycloak.createUser).not.toHaveBeenCalled();
    });

    it('names an account after its email when Google gave no name', async () => {
      await service.createFromGoogle('kc-g', 'tran.g@gmail.com');

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'tran.g' }),
      );
    });

    it('refuses an email another row holds', async () => {
      repository.findOne.mockResolvedValue({ id: 3, deletedAt: null });

      await expect(
        service.createFromGoogle('kc-g', 'g@gmail.com', 'Trần Thị G'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('reads the sign-in methods from Keycloak', async () => {
      storedUser = googleUser();
      keycloak.hasPassword.mockResolvedValue(false);
      keycloak.linkedIdentityProviders.mockResolvedValue(['google']);

      await expect(service.getSignInMethods(9)).resolves.toEqual({
        password: false,
        google: true,
      });
    });

    it('counts an account not carried over yet as password-only', async () => {
      storedUser = Object.assign(googleUser(), {
        keycloakId: null,
        password: 'hash',
      });

      await expect(service.getSignInMethods(9)).resolves.toEqual({
        password: true,
        google: false,
      });
      expect(keycloak.hasPassword).not.toHaveBeenCalled();
    });

    it('unlinks Google only from an account with a password', async () => {
      storedUser = googleUser();
      keycloak.linkedIdentityProviders.mockResolvedValue(['google']);
      keycloak.hasPassword.mockResolvedValueOnce(false);

      await expect(service.unlinkGoogle(9)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(keycloak.unlinkIdentityProvider).not.toHaveBeenCalled();

      await expect(service.unlinkGoogle(9)).resolves.toEqual({
        password: true,
        google: false,
      });
      expect(keycloak.unlinkIdentityProvider).toHaveBeenCalledWith(
        'kc-g',
        'google',
      );
    });

    describe('deleting the own account', () => {
      let softDelete: jest.SpyInstance;
      const reason = { reason: DeletionReason.NO_LONGER_NEEDED };

      beforeEach(() => {
        storedUser = googleUser();
        softDelete = jest.spyOn(service, 'softDelete').mockResolvedValue(true);
      });

      it('takes the mailed code when there is no password', async () => {
        keycloak.hasPassword.mockResolvedValue(false);

        await service.deleteOwnAccount(9, { ...reason, code: '123456' });

        expect(deletionCodes.consume).toHaveBeenCalledWith(9, '123456');
        expect(softDelete).toHaveBeenCalledWith(9, 9, expect.anything());
        expect(keycloak.passwordGrant).not.toHaveBeenCalled();
      });

      it('asks for the code, not a password, when there is no password', async () => {
        keycloak.hasPassword.mockResolvedValue(false);

        await expect(
          service.deleteOwnAccount(9, { ...reason, password: 'guess' }),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(softDelete).not.toHaveBeenCalled();
      });

      it('gives the code back when the deletion itself is refused', async () => {
        keycloak.hasPassword.mockResolvedValue(false);
        softDelete.mockRejectedValue(new ConflictException('money left'));

        await expect(
          service.deleteOwnAccount(9, { ...reason, code: '123456' }),
        ).rejects.toBeInstanceOf(ConflictException);
        expect(deletionCodes.giveBack).toHaveBeenCalledWith(9);
      });

      it('still wants the password of an account that has one', async () => {
        await expect(
          service.deleteOwnAccount(9, { ...reason, code: '123456' }),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(deletionCodes.consume).not.toHaveBeenCalled();
        expect(softDelete).not.toHaveBeenCalled();
      });
    });

    it('mails a deletion code only to an account without a password', async () => {
      storedUser = googleUser();
      keycloak.hasPassword.mockResolvedValueOnce(true);

      await expect(service.requestDeletionCode(9)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(deletionCodes.issue).not.toHaveBeenCalled();

      keycloak.hasPassword.mockResolvedValueOnce(false);
      await service.requestDeletionCode(9);
      expect(deletionGuard.assertDeletable).toHaveBeenCalledWith(9);
      expect(deletionCodes.issue).toHaveBeenCalledWith(storedUser);
    });
  });
});
