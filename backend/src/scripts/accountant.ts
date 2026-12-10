import * as dotenv from 'dotenv';
import { ConfigService } from '@nestjs/config';
import { AppDataSource } from '../data-source';
import { KeycloakService } from '../modules/keycloak/keycloak.service';
import {
  AccountantSetupError,
  createAccountant,
  parseAccountantArgs,
} from './accountant-account';

// Makes the platform's accountant (phase2-data-model.md, "Kế toán"). Run
// from backend/ with the database and Keycloak up; on the server through
// the migrate image:
//
//   npm run accountant:create -- --email ketoan@example.com --name "Nguyễn Văn A"
//   docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm \
//     migrate npm run accountant:create -- --email … --name "…"
//
// The accountant gets Keycloak's "Update password" email, chooses their own
// password and signs in on /admin/login. Add --replace when another person
// takes over: the current accountant is locked (kept, never deleted) and
// signed out.
dotenv.config();

// The set-password link stays valid this long (3 days).
const SET_PASSWORD_LINK_SECONDS = 3 * 24 * 60 * 60;

async function main(): Promise<void> {
  const input = parseAccountantArgs(process.argv.slice(2));
  const keycloak = new KeycloakService(new ConfigService());
  const frontend = (
    process.env.FRONTEND_URL ?? 'http://localhost:3001'
  ).replace(/\/+$/, '');

  await AppDataSource.initialize();
  try {
    const created = await createAccountant(AppDataSource, keycloak, input);
    console.log(
      `Accountant ${input.email} created (user id ${created.userId}).`,
    );
    for (const old of created.replaced) {
      if (old.keycloakId) {
        await keycloak
          .endAllSessions(old.keycloakId)
          .catch((error) =>
            console.warn(`Could not sign ${old.email} out: ${error}`),
          );
      }
      console.log(`Locked the previous accountant ${old.email}.`);
    }
    try {
      await keycloak.sendSetPasswordEmail(
        created.keycloakId,
        `${frontend}/admin/login?passwordSet=1`,
        SET_PASSWORD_LINK_SECONDS,
      );
      console.log(`Set-password email sent to ${input.email}.`);
    } catch (error) {
      // The account exists; "Quên mật khẩu" on /admin/login sends a link too.
      console.warn(
        `The set-password email could not be sent (${String(error)}). ` +
          `Use "Quên mật khẩu" on ${frontend}/admin/login instead.`,
      );
    }
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof AccountantSetupError ? error.message : error);
  process.exit(1);
});
