import { ConfigService } from '@nestjs/config';
import {
  KeycloakCodeError,
  KeycloakConflictError,
  KeycloakLoginError,
  KeycloakSessionError,
  KeycloakUnavailableError,
} from './keycloak.errors';
import { KeycloakService, readTokenClaims } from './keycloak.service';

const CONFIG: Record<string, string> = {
  KEYCLOAK_URL: 'http://keycloak:8080/',
  KEYCLOAK_PUBLIC_URL: 'http://localhost:8080',
  KEYCLOAK_REALM: 'legalmate',
  KEYCLOAK_CLIENT_ID: 'legalmate-backend',
  KEYCLOAK_CLIENT_SECRET: 'secret',
};

const TOKEN_URL =
  'http://keycloak:8080/realms/legalmate/protocol/openid-connect/token';
const ADMIN_URL = 'http://keycloak:8080/admin/realms/legalmate';

function service(): KeycloakService {
  return new KeycloakService({
    get: (key: string) => CONFIG[key],
    getOrThrow: (key: string) => {
      if (!(key in CONFIG)) throw new Error(`missing ${key}`);
      return CONFIG[key];
    },
  } as unknown as ConfigService);
}

function json(status: number, body: unknown, headers = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function empty(status: number, headers = {}): Response {
  return new Response(null, { status, headers });
}

// A fresh Response each time: a body can only be read once.
function serviceToken(): Response {
  return json(200, { access_token: 'service-token', expires_in: 300 });
}

const TOKENS = {
  access_token: 'access',
  refresh_token: 'refresh',
  expires_in: 900,
  refresh_expires_in: 86400,
};

describe('KeycloakService', () => {
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    fetchMock.mockRestore();
  });

  function call(index: number): { url: string; init: RequestInit } {
    const [url, init] = fetchMock.mock.calls[index] as [string, RequestInit];
    return { url, init };
  }

  it('builds the issuer from the public URL and the JWKS from the internal one', () => {
    const keycloak = service();
    expect(keycloak.issuer()).toBe('http://localhost:8080/realms/legalmate');
    expect(keycloak.jwksUri()).toBe(
      'http://keycloak:8080/realms/legalmate/protocol/openid-connect/certs',
    );
  });

  describe('passwordGrant', () => {
    it('returns the tokens and sends the client credentials', async () => {
      fetchMock.mockResolvedValueOnce(json(200, TOKENS));

      await expect(
        service().passwordGrant('a@example.com', 'Password123@'),
      ).resolves.toEqual({
        accessToken: 'access',
        refreshToken: 'refresh',
        expiresIn: 900,
        refreshExpiresIn: 86400,
      });
      const { url, init } = call(0);
      expect(url).toBe(TOKEN_URL);
      expect(init.redirect).toBe('manual');
      const form = init.body as URLSearchParams;
      expect(form.get('grant_type')).toBe('password');
      expect(form.get('username')).toBe('a@example.com');
      expect(form.get('client_id')).toBe('legalmate-backend');
      expect(form.get('client_secret')).toBe('secret');
    });

    it.each([
      [400, 'Account is not fully set up', 'emailNotVerified'],
      [400, 'Account disabled', 'disabled'],
      [401, 'Invalid user credentials', 'invalidCredentials'],
    ])(
      'tells HTTP %i "%s" apart as %s',
      async (status, description, reason) => {
        fetchMock.mockResolvedValueOnce(
          json(status, {
            error: 'invalid_grant',
            error_description: description,
          }),
        );

        const error = await service()
          .passwordGrant('a@example.com', 'x')
          .catch((e: unknown) => e);
        expect(error).toBeInstanceOf(KeycloakLoginError);
        expect((error as KeycloakLoginError).reason).toBe(reason);
      },
    );

    it('reports a server error as Keycloak being unavailable', async () => {
      fetchMock.mockResolvedValueOnce(empty(503));

      await expect(
        service().passwordGrant('a@example.com', 'x'),
      ).rejects.toBeInstanceOf(KeycloakUnavailableError);
    });

    it('reports a network failure as Keycloak being unavailable', async () => {
      fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));

      await expect(
        service().passwordGrant('a@example.com', 'x'),
      ).rejects.toBeInstanceOf(KeycloakUnavailableError);
    });
  });

  describe('refreshGrant', () => {
    it('trades the refresh token for new tokens of the same session', async () => {
      fetchMock.mockResolvedValueOnce(json(200, TOKENS));

      await expect(service().refreshGrant('old-refresh')).resolves.toEqual({
        accessToken: 'access',
        refreshToken: 'refresh',
        expiresIn: 900,
        refreshExpiresIn: 86400,
      });
      const { url, init } = call(0);
      expect(url).toBe(TOKEN_URL);
      const form = init.body as URLSearchParams;
      expect(form.get('grant_type')).toBe('refresh_token');
      expect(form.get('refresh_token')).toBe('old-refresh');
      expect(form.get('client_secret')).toBe('secret');
    });

    it.each([
      'Session not active',
      'Token is not active',
      'Invalid refresh token',
    ])(
      'reports invalid_grant "%s" as a session that has ended',
      async (description) => {
        fetchMock.mockResolvedValueOnce(
          json(400, { error: 'invalid_grant', error_description: description }),
        );

        await expect(service().refreshGrant('x')).rejects.toBeInstanceOf(
          KeycloakSessionError,
        );
      },
    );

    it('reports a server error as Keycloak being unavailable', async () => {
      fetchMock.mockResolvedValueOnce(empty(502));

      await expect(service().refreshGrant('x')).rejects.toBeInstanceOf(
        KeycloakUnavailableError,
      );
    });
  });

  describe('sessions', () => {
    it('ends every session of a user', async () => {
      fetchMock
        .mockResolvedValueOnce(serviceToken())
        .mockResolvedValueOnce(empty(204));

      await service().endAllSessions('abc');

      expect(call(1).url).toBe(`${ADMIN_URL}/users/abc/logout`);
      expect(call(1).init.method).toBe('POST');
    });

    it('ends every session but the one to keep, tolerating one already gone', async () => {
      fetchMock
        .mockResolvedValueOnce(serviceToken())
        .mockResolvedValueOnce(
          json(200, [{ id: 'keep' }, { id: 'phone' }, { id: 'gone' }]),
        )
        .mockResolvedValueOnce(empty(204))
        .mockResolvedValueOnce(empty(404));

      await service().endOtherSessions('abc', 'keep');

      expect(call(1).url).toBe(`${ADMIN_URL}/users/abc/sessions`);
      const deleted = (fetchMock.mock.calls as [string, RequestInit][])
        .slice(2)
        .map(([url, init]) => [url, init.method]);
      expect(deleted).toEqual([
        [`${ADMIN_URL}/sessions/phone`, 'DELETE'],
        [`${ADMIN_URL}/sessions/gone`, 'DELETE'],
      ]);
    });
  });

  it('reads the subject and session of a token Keycloak handed over', () => {
    const payload = Buffer.from(
      JSON.stringify({ sub: 'kc-7', sid: 'session-1' }),
    ).toString('base64url');

    expect(readTokenClaims(`header.${payload}.signature`)).toEqual({
      sub: 'kc-7',
      sid: 'session-1',
    });
  });

  describe('logout', () => {
    it('treats a refresh token Keycloak no longer knows as logged out', async () => {
      fetchMock.mockResolvedValueOnce(json(400, { error: 'invalid_grant' }));

      await expect(service().logout('old')).resolves.toBeUndefined();
    });
  });

  describe('createUser', () => {
    const NEW_USER = {
      email: 'a@example.com',
      name: 'Nguyễn Văn A',
      password: 'Password123@',
      emailVerified: false,
      locale: 'vi',
    };

    it('creates the user as the service account and returns its id', async () => {
      fetchMock
        .mockResolvedValueOnce(serviceToken())
        .mockResolvedValueOnce(
          empty(201, { Location: `${ADMIN_URL}/users/abc-123` }),
        );

      await expect(service().createUser(NEW_USER)).resolves.toBe('abc-123');
      const { url, init } = call(1);
      expect(url).toBe(`${ADMIN_URL}/users`);
      expect(init.method).toBe('POST');
      expect((init.headers as Record<string, string>).Authorization).toBe(
        'Bearer service-token',
      );
      expect(JSON.parse(init.body as string)).toEqual({
        username: 'a@example.com',
        email: 'a@example.com',
        firstName: 'Nguyễn Văn A',
        enabled: true,
        emailVerified: false,
        attributes: { locale: ['vi'] },
        credentials: [
          { type: 'password', value: 'Password123@', temporary: false },
        ],
      });
    });

    it('reports an email Keycloak already has', async () => {
      fetchMock
        .mockResolvedValueOnce(serviceToken())
        .mockResolvedValueOnce(
          json(409, { errorMessage: 'User exists with same email' }),
        );

      await expect(service().createUser(NEW_USER)).rejects.toBeInstanceOf(
        KeycloakConflictError,
      );
    });

    it('creates a user with no password when none is given', async () => {
      fetchMock
        .mockResolvedValueOnce(serviceToken())
        .mockResolvedValueOnce(
          empty(201, { Location: `${ADMIN_URL}/users/abc-123` }),
        );

      await service().createUser({ ...NEW_USER, password: undefined });
      const body = JSON.parse(call(1).init.body as string) as {
        credentials: unknown[];
      };
      expect(body.credentials).toEqual([]);
    });
  });

  it('mails the owner a link to choose their password', async () => {
    fetchMock
      .mockResolvedValueOnce(serviceToken())
      .mockResolvedValueOnce(empty(204));

    await service().sendSetPasswordEmail(
      'abc-123',
      'http://localhost:3001/admin/login',
      259200,
    );
    const { url, init } = call(1);
    const parsed = new URL(url);
    expect(parsed.pathname).toBe(
      '/admin/realms/legalmate/users/abc-123/execute-actions-email',
    );
    expect(parsed.searchParams.get('client_id')).toBe('legalmate-backend');
    expect(parsed.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3001/admin/login',
    );
    expect(parsed.searchParams.get('lifespan')).toBe('259200');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual(['UPDATE_PASSWORD']);
  });

  it('reuses the service-account token until it is about to expire', async () => {
    const keycloak = service();
    fetchMock
      .mockResolvedValueOnce(serviceToken())
      .mockResolvedValueOnce(empty(204))
      .mockResolvedValueOnce(empty(204));

    await keycloak.markEmailVerified('abc');
    await keycloak.markEmailVerified('abc');

    const tokenCalls = fetchMock.mock.calls.filter(
      ([url]) => url === TOKEN_URL,
    );
    expect(tokenCalls).toHaveLength(1);
    expect(JSON.parse(call(2).init.body as string)).toEqual({
      emailVerified: true,
    });
  });

  it('sends the verification email back to the given sign-in page', async () => {
    fetchMock
      .mockResolvedValueOnce(serviceToken())
      .mockResolvedValueOnce(empty(204));

    await service().sendVerifyEmail(
      'abc',
      'http://localhost:3001/lawyer/login?verified=1',
    );

    const url = new URL(call(1).url);
    expect(url.pathname).toBe(
      '/admin/realms/legalmate/users/abc/send-verify-email',
    );
    expect(url.searchParams.get('client_id')).toBe('legalmate-backend');
    expect(url.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3001/lawyer/login?verified=1',
    );
  });

  it('treats deleting a user Keycloak no longer has as done', async () => {
    fetchMock
      .mockResolvedValueOnce(serviceToken())
      .mockResolvedValueOnce(empty(404));

    await expect(service().deleteUser('gone')).resolves.toBeUndefined();
  });

  it('finds a user by exact email', async () => {
    fetchMock
      .mockResolvedValueOnce(serviceToken())
      .mockResolvedValueOnce(
        json(200, [{ id: 'abc', createdTimestamp: 1700000000000, email: 'x' }]),
      );

    await expect(service().findUserByEmail('a+b@example.com')).resolves.toEqual(
      { id: 'abc', createdTimestamp: 1700000000000 },
    );
    expect(call(1).url).toBe(
      `${ADMIN_URL}/users?exact=true&email=a%2Bb%40example.com`,
    );
  });

  describe('Google sign-in', () => {
    it('starts sign-ins at the public authorization endpoint', () => {
      expect(service().authorizationEndpoint()).toBe(
        'http://localhost:8080/realms/legalmate/protocol/openid-connect/auth',
      );
    });

    it('trades the code with its redirect URI and PKCE verifier', async () => {
      fetchMock.mockResolvedValueOnce(json(200, TOKENS));

      await expect(
        service().codeGrant('the-code', 'http://site/cb', 'verifier'),
      ).resolves.toMatchObject({
        accessToken: 'access',
        refreshToken: 'refresh',
      });
      const { url, init } = call(0);
      expect(url).toBe(TOKEN_URL);
      const form = init.body as URLSearchParams;
      expect(form.get('grant_type')).toBe('authorization_code');
      expect(form.get('code')).toBe('the-code');
      expect(form.get('redirect_uri')).toBe('http://site/cb');
      expect(form.get('code_verifier')).toBe('verifier');
      expect(form.get('client_secret')).toBe('secret');
    });

    it.each([
      ['invalid_grant', 'Code not valid'],
      ['invalid_grant', 'PKCE verification failed: Code mismatch'],
      ['invalid_request', 'Missing parameter: code_verifier'],
    ])(
      'reports %s "%s" as a code that was not accepted',
      async (error, description) => {
        fetchMock.mockResolvedValueOnce(
          json(400, { error, error_description: description }),
        );

        await expect(
          service().codeGrant('x', 'http://site/cb', 'v'),
        ).rejects.toBeInstanceOf(KeycloakCodeError);
      },
    );

    it('reports a wrong client secret as Keycloak being unavailable', async () => {
      fetchMock.mockResolvedValueOnce(
        json(401, { error: 'unauthorized_client' }),
      );

      await expect(
        service().codeGrant('x', 'http://site/cb', 'v'),
      ).rejects.toBeInstanceOf(KeycloakUnavailableError);
    });

    it('tells whether a user has a password', async () => {
      fetchMock
        .mockResolvedValueOnce(serviceToken())
        .mockResolvedValueOnce(json(200, [{ type: 'password' }]))
        .mockResolvedValueOnce(json(200, []));
      const keycloak = service();

      await expect(keycloak.hasPassword('kc-1')).resolves.toBe(true);
      await expect(keycloak.hasPassword('kc-2')).resolves.toBe(false);
      expect(call(1).url).toBe(`${ADMIN_URL}/users/kc-1/credentials`);
    });

    it('lists and removes identity provider links', async () => {
      fetchMock
        .mockResolvedValueOnce(serviceToken())
        .mockResolvedValueOnce(
          json(200, [{ identityProvider: 'google', userId: 'g-1' }]),
        )
        .mockResolvedValueOnce(empty(204))
        .mockResolvedValueOnce(empty(404));
      const keycloak = service();

      await expect(keycloak.linkedIdentityProviders('kc-1')).resolves.toEqual([
        'google',
      ]);
      await keycloak.unlinkIdentityProvider('kc-1', 'google');
      // Already unlinked is as good.
      await keycloak.unlinkIdentityProvider('kc-1', 'google');
      expect(call(2)).toMatchObject({
        url: `${ADMIN_URL}/users/kc-1/federated-identity/google`,
        init: { method: 'DELETE' },
      });
    });

    it.each([
      [json(200, { alias: 'google', enabled: true }), true],
      [json(200, { alias: 'google', enabled: false }), false],
      [json(404, { error: 'not found' }), false],
      // The service account without view-identity-providers.
      [json(403, { error: 'forbidden' }), false],
    ])('reads whether Google is on (%#)', async (response, enabled) => {
      fetchMock
        .mockResolvedValueOnce(serviceToken())
        .mockResolvedValueOnce(response);

      await expect(service().isIdentityProviderEnabled('google')).resolves.toBe(
        enabled,
      );
      expect(call(1).url).toBe(
        `${ADMIN_URL}/identity-provider/instances/google`,
      );
    });
  });
});
