import { Role } from '../global/globalEnum';
import { User } from '../modules/user/entities/user.entity';
import type { KeycloakService } from '../modules/keycloak/keycloak.service';
import type { DataSource } from 'typeorm';

// The platform has exactly one accountant (phase2-data-model.md, "Kế toán"),
// made with `npm run accountant:create` rather than from a screen. The
// person chooses their own password from Keycloak's email, so the admin
// never knows it and the audit trail names the right person.

export interface AccountantInput {
  email: string;
  name: string;
  // Lock the current accountant first (a new person takes over). The old
  // account is kept, never deleted, so what it did still names it.
  replace: boolean;
}

export interface AccountantCreated {
  userId: number;
  keycloakId: string;
  // The accounts locked by --replace.
  replaced: { id: number; email: string; keycloakId: string | null }[];
}

export const USAGE =
  'npm run accountant:create -- --email <email> --name "<full name>" [--replace]';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_MAX_LENGTH = 100;

export class AccountantSetupError extends Error {}

export function parseAccountantArgs(argv: string[]): AccountantInput {
  const value = (flag: string): string | undefined => {
    const index = argv.indexOf(flag);
    return index === -1 ? undefined : argv[index + 1];
  };
  const email = value('--email')?.trim().toLowerCase();
  const name = value('--name')?.trim();
  if (!email || !EMAIL_PATTERN.test(email)) {
    throw new AccountantSetupError(`A valid --email is required.\n${USAGE}`);
  }
  if (!name || name.startsWith('--') || name.length > NAME_MAX_LENGTH) {
    throw new AccountantSetupError(
      `--name is required (at most ${NAME_MAX_LENGTH} characters).\n${USAGE}`,
    );
  }
  return { email, name, replace: argv.includes('--replace') };
}

export async function createAccountant(
  dataSource: DataSource,
  keycloak: Pick<
    KeycloakService,
    'findUserByEmail' | 'createUser' | 'deleteUser'
  >,
  input: AccountantInput,
): Promise<AccountantCreated> {
  const users = dataSource.getRepository(User);
  // withDeleted: a soft-deleted account still holds its email.
  if (
    await users.exists({ where: { email: input.email }, withDeleted: true })
  ) {
    throw new AccountantSetupError(`${input.email} already has an account.`);
  }
  const current = await users.findBy({
    role: Role.ACCOUNTANT,
    isActive: true,
  });
  if (current.length > 0 && !input.replace) {
    throw new AccountantSetupError(
      `The accountant is already ${current.map((user) => user.email).join(', ')}. ` +
        'Add --replace to lock that account and hand over to the new one.',
    );
  }
  if (await keycloak.findUserByEmail(input.email)) {
    throw new AccountantSetupError(
      `Keycloak already has a user with ${input.email}.`,
    );
  }

  const keycloakId = await keycloak.createUser({
    email: input.email,
    name: input.name,
    emailVerified: true,
    locale: 'vi',
  });
  try {
    return await dataSource.transaction(async (manager) => {
      // Locked before the new row goes in: the partial unique index lets
      // only one unlocked accountant exist (migration 067).
      const replaced = current.map(({ id, email, keycloakId: kcId }) => ({
        id,
        email,
        keycloakId: kcId,
      }));
      if (replaced.length > 0) {
        await manager.update(
          User,
          replaced.map((user) => user.id),
          { isActive: false },
        );
      }
      const { identifiers } = await manager.insert(User, {
        email: input.email,
        name: input.name,
        password: null,
        keycloakId,
        role: Role.ACCOUNTANT,
      });
      return { userId: identifiers[0].id as number, keycloakId, replaced };
    });
  } catch (error) {
    // Nothing points at the Keycloak user yet.
    await keycloak.deleteUser(keycloakId).catch(() => undefined);
    throw error;
  }
}
