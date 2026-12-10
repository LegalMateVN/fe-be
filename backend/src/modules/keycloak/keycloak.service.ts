import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  KeycloakCodeError,
  KeycloakConflictError,
  KeycloakLoginError,
  KeycloakSessionError,
  KeycloakUnavailableError,
} from './keycloak.errors';

const REQUEST_TIMEOUT_MS = 10_000;
// Renew the service-account token this long before Keycloak says it expires,
// so a request never leaves with a token that dies on the way.
const ADMIN_TOKEN_MARGIN_MS = 30_000;

export interface KeycloakTokens {
  accessToken: string;
  refreshToken: string;
  // Seconds, as Keycloak reports them.
  expiresIn: number;
  refreshExpiresIn: number;
}

// The claims of a Keycloak access token the backend reads outside the
// JwtStrategy: who it was issued to, which session it belongs to, and — for
// a Google sign-in that has no account yet — the email and name Google gave.
export interface KeycloakTokenClaims {
  sub: string;
  sid?: string;
  email?: string;
  name?: string;
}

// The identity provider alias Google is configured under in the realm
// (src/scripts/keycloak-google.ts).
export const GOOGLE_IDP_ALIAS = 'google';

export interface NewKeycloakUser {
  email: string;
  name: string;
  // Left out for an account whose owner sets it from an email
  // (sendSetPasswordEmail), so nobody else ever knows it.
  password?: string;
  emailVerified: boolean;
  // Language of the verification email ("vi" / "en").
  locale: string;
}

export interface KeycloakUserSummary {
  id: string;
  // Epoch milliseconds.
  createdTimestamp: number;
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  refresh_expires_in: number;
}

// Talks to the Keycloak realm over REST (keycloak-auth.md): the token
// endpoint for passwords (and to end a session), the Admin API — as the
// legalmate-backend service account — for users. The users table stays the
// source of truth for role, lock and deletion; Keycloak holds the password
// and whether the email is verified.
@Injectable()
export class KeycloakService {
  private adminToken: { value: string; expiresAt: number } | null = null;

  constructor(private readonly configService: ConfigService) {}

  // The "iss" of every token: the URL browsers use, which is not
  // necessarily the one the backend calls (http://keycloak:8080 in Docker).
  issuer(): string {
    return `${this.publicUrl()}/realms/${this.realm()}`;
  }

  // Fetched over the backend's own route to Keycloak.
  jwksUri(): string {
    return `${this.realmUrl()}/protocol/openid-connect/certs`;
  }

  clientId(): string {
    return this.configService.getOrThrow<string>('KEYCLOAK_CLIENT_ID');
  }

  // Where a browser (or the app's system browser) starts a sign-in with
  // Google: the client's browser flow sends it straight on to Google
  // (keycloak-auth.md, "Đăng nhập bằng Google").
  authorizationEndpoint(): string {
    return `${this.issuer()}/protocol/openid-connect/auth`;
  }

  async passwordGrant(
    email: string,
    password: string,
  ): Promise<KeycloakTokens> {
    const response = await this.tokenRequest({
      grant_type: 'password',
      username: email,
      password,
    });
    if (response.ok) return toTokens((await response.json()) as TokenResponse);
    if (response.status === 400 || response.status === 401) {
      const body = await readError(response);
      if (body.error === 'invalid_grant') {
        if (body.description === 'Account is not fully set up') {
          throw new KeycloakLoginError('emailNotVerified');
        }
        if (body.description === 'Account disabled') {
          throw new KeycloakLoginError('disabled');
        }
        throw new KeycloakLoginError('invalidCredentials');
      }
    }
    throw new KeycloakUnavailableError(
      `token endpoint HTTP ${response.status}`,
    );
  }

  // The end of a sign-in in the browser: the code Keycloak handed the
  // redirect URI, with the PKCE verifier only the page that started the
  // sign-in holds. Opens a Keycloak session like the password grant does.
  async codeGrant(
    code: string,
    redirectUri: string,
    codeVerifier: string,
  ): Promise<KeycloakTokens> {
    const response = await this.tokenRequest({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });
    if (response.ok) return toTokens((await response.json()) as TokenResponse);
    if (response.status === 400) {
      const body = await readError(response);
      if (body.error === 'invalid_grant' || body.error === 'invalid_request') {
        throw new KeycloakCodeError(body.description);
      }
    }
    throw new KeycloakUnavailableError(
      `token endpoint HTTP ${response.status}`,
    );
  }

  // A new access token for the session behind the refresh token. No
  // rotation (keycloak-auth.md): Keycloak hands back a refresh token of the
  // same session, and the one sent stays usable until the session ends, so
  // two tabs or devices refreshing at once never lock each other out.
  async refreshGrant(refreshToken: string): Promise<KeycloakTokens> {
    const response = await this.tokenRequest({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
    if (response.ok) return toTokens((await response.json()) as TokenResponse);
    if (response.status === 400 || response.status === 401) {
      const body = await readError(response);
      if (body.error === 'invalid_grant') {
        throw new KeycloakSessionError(body.description);
      }
    }
    throw new KeycloakUnavailableError(
      `token endpoint HTTP ${response.status}`,
    );
  }

  // Ends the Keycloak session behind the refresh token. A token Keycloak no
  // longer knows is already as logged out as it gets.
  async logout(refreshToken: string): Promise<void> {
    const response = await this.send(
      `${this.realmUrl()}/protocol/openid-connect/logout`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: this.clientForm({ refresh_token: refreshToken }),
      },
    );
    if (response.ok || response.status === 400) return;
    throw new KeycloakUnavailableError(`logout HTTP ${response.status}`);
  }

  // Returns the new user's id (the "sub" of their tokens).
  async createUser(user: NewKeycloakUser): Promise<string> {
    const response = await this.admin('POST', '/users', {
      username: user.email,
      email: user.email,
      firstName: user.name,
      enabled: true,
      emailVerified: user.emailVerified,
      attributes: { locale: [user.locale] },
      credentials:
        user.password === undefined
          ? []
          : [{ type: 'password', value: user.password, temporary: false }],
    });
    if (response.status === 409) throw new KeycloakConflictError();
    expectStatus(response, 201, 'create user');
    const id = response.headers.get('location')?.split('/').pop();
    if (!id) throw new KeycloakUnavailableError('create user: no Location');
    return id;
  }

  async findUserByEmail(email: string): Promise<KeycloakUserSummary | null> {
    const response = await this.admin(
      'GET',
      `/users?exact=true&email=${encodeURIComponent(email)}`,
    );
    expectStatus(response, 200, 'find user');
    const users = (await response.json()) as KeycloakUserSummary[];
    const user = users[0];
    return user
      ? { id: user.id, createdTimestamp: user.createdTimestamp }
      : null;
  }

  // Already gone counts as deleted.
  async deleteUser(id: string): Promise<void> {
    const response = await this.admin('DELETE', `/users/${id}`);
    if (response.status === 404) return;
    expectStatus(response, 204, 'delete user');
  }

  // Keycloak's own "Verify email" mail. The link opens Keycloak's confirm
  // page, then redirectUri (LegalMateVN's sign-in page) once confirmed.
  async sendVerifyEmail(id: string, redirectUri: string): Promise<void> {
    const query = new URLSearchParams({
      client_id: this.clientId(),
      redirect_uri: redirectUri,
    });
    const response = await this.admin(
      'PUT',
      `/users/${id}/send-verify-email?${query.toString()}`,
    );
    expectStatus(response, 204, 'send verify email');
  }

  // Keycloak's "Update password" mail: the link lets the owner choose a
  // password, then goes on to redirectUri. Valid for `lifespanSeconds`.
  async sendSetPasswordEmail(
    id: string,
    redirectUri: string,
    lifespanSeconds: number,
  ): Promise<void> {
    const query = new URLSearchParams({
      client_id: this.clientId(),
      redirect_uri: redirectUri,
      lifespan: String(lifespanSeconds),
    });
    const response = await this.admin(
      'PUT',
      `/users/${id}/execute-actions-email?${query.toString()}`,
      ['UPDATE_PASSWORD'],
    );
    expectStatus(response, 204, 'send set-password email');
  }

  async isEmailVerified(id: string): Promise<boolean> {
    const response = await this.admin('GET', `/users/${id}`);
    expectStatus(response, 200, 'get user');
    const user = (await response.json()) as { emailVerified?: boolean };
    return user.emailVerified === true;
  }

  async markEmailVerified(id: string): Promise<void> {
    await this.updateUser(id, { emailVerified: true });
  }

  async setPassword(id: string, password: string): Promise<void> {
    const response = await this.admin('PUT', `/users/${id}/reset-password`, {
      type: 'password',
      value: password,
      temporary: false,
    });
    expectStatus(response, 204, 'set password');
  }

  // Whether the user can sign in with a password at all: an account made
  // through Google has none until its owner sets one (forgot password).
  async hasPassword(id: string): Promise<boolean> {
    const response = await this.admin('GET', `/users/${id}/credentials`);
    expectStatus(response, 200, 'list credentials');
    const credentials = (await response.json()) as { type: string }[];
    return credentials.some((credential) => credential.type === 'password');
  }

  // The identity providers (aliases) the user is linked to.
  async linkedIdentityProviders(id: string): Promise<string[]> {
    const response = await this.admin('GET', `/users/${id}/federated-identity`);
    expectStatus(response, 200, 'list linked identity providers');
    const links = (await response.json()) as { identityProvider: string }[];
    return links.map((link) => link.identityProvider);
  }

  // Not linked (any more) counts as unlinked.
  async unlinkIdentityProvider(id: string, alias: string): Promise<void> {
    const response = await this.admin(
      'DELETE',
      `/users/${id}/federated-identity/${encodeURIComponent(alias)}`,
    );
    if (response.status === 404) return;
    expectStatus(response, 204, 'unlink identity provider');
  }

  // Configured and switched on in the realm. Reading it needs the service
  // account's view-identity-providers role, which the same setup script
  // grants; without it (script never run) the answer is "no".
  async isIdentityProviderEnabled(alias: string): Promise<boolean> {
    const response = await this.admin(
      'GET',
      `/identity-provider/instances/${encodeURIComponent(alias)}`,
    );
    if (response.status === 404 || response.status === 403) return false;
    expectStatus(response, 200, 'get identity provider');
    const provider = (await response.json()) as { enabled?: boolean };
    return provider.enabled === true;
  }

  // Every session of the user, on every device (the end of a password
  // reset). Their refresh tokens stop working at once; access tokens already
  // out run until they expire (15 minutes).
  async endAllSessions(id: string): Promise<void> {
    const response = await this.admin('POST', `/users/${id}/logout`);
    if (response.status === 404) return;
    expectStatus(response, 204, 'end sessions');
  }

  // Every session but one (a password change keeps the device it was made
  // on signed in). `keepSessionId` is the "sid" of that device's token.
  async endOtherSessions(id: string, keepSessionId: string): Promise<void> {
    const response = await this.admin('GET', `/users/${id}/sessions`);
    if (response.status === 404) return;
    expectStatus(response, 200, 'list sessions');
    const sessions = (await response.json()) as { id: string }[];
    for (const session of sessions) {
      if (session.id === keepSessionId) continue;
      await this.endSession(session.id);
    }
  }

  // One session, by its "sid" (a device replaced by a newer sign-in of the
  // same kind, see UserSessionService).
  async endSession(sessionId: string): Promise<void> {
    const ended = await this.admin(
      'DELETE',
      `/sessions/${encodeURIComponent(sessionId)}`,
    );
    // Gone in the meantime (logged out, expired) is as good as ended.
    if (ended.status !== 404) expectStatus(ended, 204, 'end session');
  }

  private async updateUser(
    id: string,
    changes: Record<string, unknown>,
  ): Promise<void> {
    const response = await this.admin('PUT', `/users/${id}`, changes);
    expectStatus(response, 204, 'update user');
  }

  private async admin(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<Response> {
    const token = await this.serviceAccountToken();
    return this.send(`${this.baseUrl()}/admin/realms/${this.realm()}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  private async serviceAccountToken(): Promise<string> {
    if (this.adminToken && this.adminToken.expiresAt > Date.now()) {
      return this.adminToken.value;
    }
    const response = await this.tokenRequest({
      grant_type: 'client_credentials',
    });
    expectStatus(response, 200, 'service account token');
    const body = (await response.json()) as TokenResponse;
    this.adminToken = {
      value: body.access_token,
      expiresAt: Date.now() + body.expires_in * 1000 - ADMIN_TOKEN_MARGIN_MS,
    };
    return body.access_token;
  }

  private tokenRequest(fields: Record<string, string>): Promise<Response> {
    return this.send(`${this.realmUrl()}/protocol/openid-connect/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: this.clientForm(fields),
    });
  }

  private clientForm(fields: Record<string, string>): URLSearchParams {
    return new URLSearchParams({
      client_id: this.clientId(),
      client_secret: this.configService.getOrThrow<string>(
        'KEYCLOAK_CLIENT_SECRET',
      ),
      ...fields,
    });
  }

  private async send(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(url, {
        ...init,
        // Never follow a redirect: it would carry the client secret or the
        // service-account token to wherever it points.
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new KeycloakUnavailableError(
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private realmUrl(): string {
    return `${this.baseUrl()}/realms/${this.realm()}`;
  }

  private baseUrl(): string {
    return trimSlash(this.configService.getOrThrow<string>('KEYCLOAK_URL'));
  }

  private publicUrl(): string {
    return trimSlash(
      this.configService.get<string>('KEYCLOAK_PUBLIC_URL') ||
        this.configService.getOrThrow<string>('KEYCLOAK_URL'),
    );
  }

  private realm(): string {
    return this.configService.get<string>('KEYCLOAK_REALM') || 'legalmate';
  }
}

// Reads the payload of a token that came straight from Keycloak over the
// backend's own connection — nothing to verify there. Tokens from a client
// go through the JwtStrategy instead.
export function readTokenClaims(token: string): KeycloakTokenClaims {
  const payload = token.split('.')[1] ?? '';
  return JSON.parse(
    Buffer.from(payload, 'base64url').toString('utf8'),
  ) as KeycloakTokenClaims;
}

function toTokens(body: TokenResponse): KeycloakTokens {
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresIn: body.expires_in,
    refreshExpiresIn: body.refresh_expires_in,
  };
}

async function readError(
  response: Response,
): Promise<{ error?: string; description?: string }> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
    error_description?: string;
  } | null;
  return { error: body?.error, description: body?.error_description };
}

function expectStatus(response: Response, status: number, what: string): void {
  if (response.status !== status) {
    throw new KeycloakUnavailableError(`${what}: HTTP ${response.status}`);
  }
}

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}
