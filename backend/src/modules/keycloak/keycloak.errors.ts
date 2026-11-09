import { Logger, ServiceUnavailableException } from '@nestjs/common';

// Why Keycloak refused a password (keycloak-auth.md, "Đã kiểm chứng"):
// "Invalid user credentials" (also what a brute-force lockout looks like),
// "Account is not fully set up" (the only required action this realm uses is
// VERIFY_EMAIL) and "Account disabled".
export type KeycloakLoginFailure =
  'invalidCredentials' | 'emailNotVerified' | 'disabled';

export class KeycloakLoginError extends Error {
  constructor(readonly reason: KeycloakLoginFailure) {
    super(`Keycloak refused the password: ${reason}`);
  }
}

// The email already has a Keycloak user.
export class KeycloakConflictError extends Error {
  constructor() {
    super('Keycloak already has a user with this email');
  }
}

// Keycloak is down, timed out or answered something unexpected — nothing
// the caller did wrong. An HTTP exception so it reaches the client as a 503
// with a translated message wherever it is thrown; the detail only goes to
// the log.
export class KeycloakUnavailableError extends ServiceUnavailableException {
  constructor(detail: string) {
    new Logger('Keycloak').warn(`Keycloak request failed: ${detail}`);
    super('auth.identityUnavailable', {
      cause: new Error(`Keycloak request failed: ${detail}`),
    });
  }
}
