import { Role } from '../global/globalEnum';
import { User } from '../modules/user/entities/user.entity';
import {
  AccountantSetupError,
  createAccountant,
  parseAccountantArgs,
} from './accountant-account';
import type { DataSource } from 'typeorm';

describe('parseAccountantArgs', () => {
  it('reads the email (lower-cased), the name and --replace', () => {
    expect(
      parseAccountantArgs([
        '--email',
        ' KeToan@Example.com ',
        '--name',
        'Nguyễn Văn A',
        '--replace',
      ]),
    ).toEqual({
      email: 'ketoan@example.com',
      name: 'Nguyễn Văn A',
      replace: true,
    });
  });

  it.each([
    [['--name', 'A']],
    [['--email', 'not-an-email', '--name', 'A']],
    [['--email', 'a@example.com']],
    [['--email', 'a@example.com', '--name', '--replace']],
  ])('refuses %j', (argv) => {
    expect(() => parseAccountantArgs(argv)).toThrow(AccountantSetupError);
  });
});

describe('createAccountant', () => {
  const input = { email: 'new@example.com', name: 'Kế Toán', replace: false };
  const current = {
    id: 7,
    email: 'old@example.com',
    keycloakId: 'old-kc',
  } as User;

  function setup({
    emailTaken = false,
    accountants = [] as User[],
    keycloakHasEmail = false,
    insertFails = false,
  } = {}) {
    const manager = {
      update: jest.fn().mockResolvedValue(undefined),
      insert: insertFails
        ? jest.fn().mockRejectedValue(new Error('unique violation'))
        : jest.fn().mockResolvedValue({ identifiers: [{ id: 42 }] }),
    };
    const dataSource = {
      getRepository: () => ({
        exists: jest.fn().mockResolvedValue(emailTaken),
        findBy: jest.fn().mockResolvedValue(accountants),
      }),
      transaction: (work: (m: typeof manager) => Promise<unknown>) =>
        work(manager),
    } as unknown as DataSource;
    const keycloak = {
      findUserByEmail: jest
        .fn()
        .mockResolvedValue(
          keycloakHasEmail ? { id: 'x', createdTimestamp: 0 } : null,
        ),
      createUser: jest.fn().mockResolvedValue('new-kc'),
      deleteUser: jest.fn().mockResolvedValue(undefined),
    };
    return { dataSource, keycloak, manager };
  }

  it('makes a verified Keycloak user with no password and the accountant row', async () => {
    const { dataSource, keycloak, manager } = setup();

    await expect(
      createAccountant(dataSource, keycloak, input),
    ).resolves.toEqual({ userId: 42, keycloakId: 'new-kc', replaced: [] });
    expect(keycloak.createUser).toHaveBeenCalledWith({
      email: 'new@example.com',
      name: 'Kế Toán',
      emailVerified: true,
      locale: 'vi',
    });
    expect(manager.update).not.toHaveBeenCalled();
    expect(manager.insert).toHaveBeenCalledWith(User, {
      email: 'new@example.com',
      name: 'Kế Toán',
      password: null,
      keycloakId: 'new-kc',
      role: Role.ACCOUNTANT,
    });
  });

  it('refuses a second accountant without --replace', async () => {
    const { dataSource, keycloak } = setup({ accountants: [current] });

    await expect(createAccountant(dataSource, keycloak, input)).rejects.toThrow(
      /--replace/,
    );
    expect(keycloak.createUser).not.toHaveBeenCalled();
  });

  it('locks the current accountant before adding the new one with --replace', async () => {
    const { dataSource, keycloak, manager } = setup({ accountants: [current] });

    const created = await createAccountant(dataSource, keycloak, {
      ...input,
      replace: true,
    });

    expect(created.replaced).toEqual([
      { id: 7, email: 'old@example.com', keycloakId: 'old-kc' },
    ]);
    expect(manager.update).toHaveBeenCalledWith(User, [7], {
      isActive: false,
    });
    expect(manager.update.mock.invocationCallOrder[0]).toBeLessThan(
      manager.insert.mock.invocationCallOrder[0],
    );
  });

  it.each([
    ['the email already has an account', { emailTaken: true }],
    ['Keycloak already has the email', { keycloakHasEmail: true }],
  ])('refuses when %s', async (_case, options) => {
    const { dataSource, keycloak } = setup(options);

    await expect(
      createAccountant(dataSource, keycloak, input),
    ).rejects.toBeInstanceOf(AccountantSetupError);
    expect(keycloak.createUser).not.toHaveBeenCalled();
  });

  it('removes the Keycloak user again when the row cannot be saved', async () => {
    const { dataSource, keycloak } = setup({ insertFails: true });

    await expect(createAccountant(dataSource, keycloak, input)).rejects.toThrow(
      'unique violation',
    );
    expect(keycloak.deleteUser).toHaveBeenCalledWith('new-kc');
  });
});
