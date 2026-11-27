import * as dotenv from 'dotenv';

// Sets up "Sign in with Google" on a running Keycloak (keycloak-auth.md,
// "Đăng nhập bằng Google"). Run from backend/ with Keycloak up; safe to run
// again (deploy.sh runs it on every deploy that has Google keys):
//
//   npm run keycloak:google
//     Google itself, with GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET from .env
//     (an OAuth client of type "Web application" in Google Cloud Console;
//     its redirect URI is printed at the end).
//
//   npm run keycloak:google -- --fake
//     For local testing and Playwright, without a Google account: a second
//     realm "fake-google" stands in for Google (users are made with the
//     Admin API, any email). Never on a server.
//
//   npm run keycloak:google -- --off
//     Switches the Google sign-in off again (the buttons disappear).
//
// Not in realm-legalmate.json: Keycloak imports that file once, into an
// empty Keycloak, and never reads it (or the env it refers to) again — the
// Google keys usually come later than the first start.
dotenv.config();

const FIRST_LOGIN_FLOW = 'legalmate first broker login';
const LINKING_FLOW = 'legalmate user creation or linking';
const EXISTING_ACCOUNT_FLOW = 'legalmate handle existing account';
const BROWSER_FLOW = 'legalmate google sign-in';
const IDP_ALIAS = 'google';
const FAKE_REALM = 'fake-google';
const FAKE_CLIENT = 'legalmate-broker';
const FAKE_SECRET = 'fake-google-secret';

const env = (key: string, fallback?: string): string => {
  const value = process.env[key]?.trim() || fallback;
  if (!value) throw new Error(`Set ${key} in backend/.env first.`);
  return value.replace(/\/+$/, '');
};

const keycloakUrl = env('KEYCLOAK_URL');
const publicUrl = env('KEYCLOAK_PUBLIC_URL', keycloakUrl);
const realm = env('KEYCLOAK_REALM', 'legalmate');
const clientId = env('KEYCLOAK_CLIENT_ID', 'legalmate-backend');

let adminToken = '';

async function admin<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
  okStatuses: number[] = [200, 201, 204],
): Promise<{ status: number; data: T }> {
  const response = await fetch(`${keycloakUrl}/admin/realms${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${adminToken}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!okStatuses.includes(response.status)) {
    throw new Error(`${method} ${path}: HTTP ${response.status} ${text}`);
  }
  return {
    status: response.status,
    data: (text ? JSON.parse(text) : null) as T,
  };
}

async function signIn(): Promise<void> {
  const response = await fetch(
    `${keycloakUrl}/realms/master/protocol/openid-connect/token`,
    {
      method: 'POST',
      body: new URLSearchParams({
        client_id: 'admin-cli',
        grant_type: 'password',
        username: env('KEYCLOAK_ADMIN_USERNAME', 'admin'),
        password: env('KEYCLOAK_ADMIN_PASSWORD', 'admin'),
      }),
    },
  );
  if (!response.ok) {
    throw new Error(
      `Keycloak admin sign-in failed (HTTP ${response.status}): check KEYCLOAK_URL and KEYCLOAK_ADMIN_USERNAME / KEYCLOAK_ADMIN_PASSWORD.`,
    );
  }
  adminToken = ((await response.json()) as { access_token: string })
    .access_token;
}

interface Flow {
  id: string;
  alias: string;
}

interface Execution {
  id: string;
  requirement: string;
  displayName?: string;
  providerId?: string;
  authenticationConfig?: string;
}

const flowPath = (alias: string) =>
  `/${realm}/authentication/flows/${encodeURIComponent(alias)}`;

async function findFlow(alias: string): Promise<Flow | undefined> {
  const { data } = await admin<Flow[]>('GET', `/${realm}/authentication/flows`);
  return data.find((flow) => flow.alias === alias);
}

async function setRequirement(
  parentAlias: string,
  find: (execution: Execution) => boolean,
  requirement: string,
): Promise<Execution> {
  const { data } = await admin<Execution[]>(
    'GET',
    `${flowPath(parentAlias)}/executions`,
  );
  const execution = [...data].reverse().find(find);
  if (!execution) throw new Error(`Step missing in "${parentAlias}"`);
  execution.requirement = requirement;
  await admin('PUT', `${flowPath(parentAlias)}/executions`, execution);
  return execution;
}

async function addStep(
  parentAlias: string,
  provider: string,
  requirement: string,
  config?: { alias: string; config: Record<string, string> },
): Promise<void> {
  await admin('POST', `${flowPath(parentAlias)}/executions/execution`, {
    provider,
  });
  const execution = await setRequirement(
    parentAlias,
    (step) => step.providerId === provider,
    requirement,
  );
  if (config) {
    await admin(
      'POST',
      `/${realm}/authentication/executions/${execution.id}/config`,
      config,
    );
  }
}

async function addSubFlow(
  parentAlias: string,
  alias: string,
  requirement: string,
): Promise<void> {
  await admin('POST', `${flowPath(parentAlias)}/executions/flow`, {
    alias,
    type: 'basic-flow',
    provider: 'registration-page-form',
    description: '',
  });
  await setRequirement(
    parentAlias,
    (step) => step.displayName === alias,
    requirement,
  );
}

// What Keycloak does the first time a Google account arrives: no review
// page (Google gave name and email); a new email becomes a new user; an
// email that already has an account asks first ("Liên kết Google?") and
// then for that account's password. No email-link alternative: the person
// asked for the password route (keycloak-auth.md).
async function ensureFirstLoginFlow(): Promise<void> {
  if (await findFlow(FIRST_LOGIN_FLOW)) return;
  await admin('POST', `/${realm}/authentication/flows`, {
    alias: FIRST_LOGIN_FLOW,
    description:
      'First sign-in with Google: a new user, or linking an existing account after its password',
    providerId: 'basic-flow',
    topLevel: true,
    builtIn: false,
  });
  await addStep(FIRST_LOGIN_FLOW, 'idp-review-profile', 'REQUIRED', {
    alias: 'legalmate review profile',
    config: { 'update.profile.on.first.login': 'off' },
  });
  await addSubFlow(FIRST_LOGIN_FLOW, LINKING_FLOW, 'REQUIRED');
  await addStep(LINKING_FLOW, 'idp-create-user-if-unique', 'ALTERNATIVE', {
    alias: 'legalmate create user if unique',
    config: { 'require.password.update.after.registration': 'false' },
  });
  await addSubFlow(LINKING_FLOW, EXISTING_ACCOUNT_FLOW, 'ALTERNATIVE');
  await addStep(EXISTING_ACCOUNT_FLOW, 'idp-confirm-link', 'REQUIRED');
  await addStep(
    EXISTING_ACCOUNT_FLOW,
    'idp-username-password-form',
    'REQUIRED',
  );
  console.log(`Created flow "${FIRST_LOGIN_FLOW}".`);
}

// The backend client's browser flow: straight on to Google, so Keycloak's
// own password form is never a second way in.
async function ensureBrowserFlow(): Promise<string> {
  const existing = await findFlow(BROWSER_FLOW);
  if (existing) return existing.id;
  await admin('POST', `/${realm}/authentication/flows`, {
    alias: BROWSER_FLOW,
    description:
      "The backend client's browser flow: straight to Google, never a Keycloak password form",
    providerId: 'basic-flow',
    topLevel: true,
    builtIn: false,
  });
  await addStep(BROWSER_FLOW, 'identity-provider-redirector', 'REQUIRED', {
    alias: 'legalmate google redirector',
    config: { defaultProvider: IDP_ALIAS },
  });
  console.log(`Created flow "${BROWSER_FLOW}".`);
  const created = await findFlow(BROWSER_FLOW);
  if (!created) throw new Error(`Flow "${BROWSER_FLOW}" was not created`);
  return created.id;
}

// Where the app's in-app browser comes back with the code (mobile
// services/google_sign_in_browser.dart); the web's pages are already
// allowed by the realm file (FRONTEND_URL/*).
const APP_REDIRECT_URI = 'legalmate://auth/google';

interface Client {
  id: string;
  standardFlowEnabled?: boolean;
  redirectUris?: string[];
  attributes?: Record<string, string>;
  authenticationFlowBindingOverrides?: Record<string, string>;
}

// The code flow with PKCE, for the sign-in pages and the app (which comes
// back on its own scheme).
async function configureClient(browserFlowId: string): Promise<void> {
  const { data } = await admin<Client[]>(
    'GET',
    `/${realm}/clients?clientId=${encodeURIComponent(clientId)}`,
  );
  const client = data[0];
  if (!client) throw new Error(`Client ${clientId} not found in ${realm}`);
  client.standardFlowEnabled = true;
  if (!client.redirectUris?.includes(APP_REDIRECT_URI)) {
    client.redirectUris = [...(client.redirectUris ?? []), APP_REDIRECT_URI];
  }
  client.attributes = {
    ...client.attributes,
    'pkce.code.challenge.method': 'S256',
  };
  client.authenticationFlowBindingOverrides = {
    ...client.authenticationFlowBindingOverrides,
    browser: browserFlowId,
  };
  await admin('PUT', `/${realm}/clients/${client.id}`, client);

  // The backend asks whether Google is on (GET /auth/google).
  const { data: serviceUser } = await admin<{ id: string }>(
    'GET',
    `/${realm}/clients/${client.id}/service-account-user`,
  );
  const { data: managementClients } = await admin<{ id: string }[]>(
    'GET',
    `/${realm}/clients?clientId=realm-management`,
  );
  const managementId = managementClients[0].id;
  const { data: role } = await admin<{ id: string; name: string }>(
    'GET',
    `/${realm}/clients/${managementId}/roles/view-identity-providers`,
  );
  await admin(
    'POST',
    `/${realm}/users/${serviceUser.id}/role-mappings/clients/${managementId}`,
    [role],
  );
}

async function upsertIdentityProvider(
  representation: Record<string, unknown>,
): Promise<void> {
  const { status, data } = await admin<{ providerId: string }>(
    'GET',
    `/${realm}/identity-provider/instances/${IDP_ALIAS}`,
    undefined,
    [200, 404],
  );
  if (status === 200 && data.providerId !== representation.providerId) {
    // The test stand-in replaced by Google itself, or back: Keycloak can't
    // change a provider's type, and the links made with the old one belong
    // to accounts of the other "Google" anyway.
    await admin('DELETE', `/${realm}/identity-provider/instances/${IDP_ALIAS}`);
    console.log('Removed the previous "google" provider and its links.');
  }
  if (status === 404 || data.providerId !== representation.providerId) {
    await admin(
      'POST',
      `/${realm}/identity-provider/instances`,
      representation,
    );
  } else {
    await admin(
      'PUT',
      `/${realm}/identity-provider/instances/${IDP_ALIAS}`,
      representation,
    );
  }
}

function identityProvider(
  providerId: string,
  config: Record<string, string>,
): Record<string, unknown> {
  return {
    alias: IDP_ALIAS,
    displayName: 'Google',
    providerId,
    enabled: true,
    // Google only hands over addresses it verified.
    trustEmail: true,
    storeToken: false,
    hideOnLogin: true,
    firstBrokerLoginFlowAlias: FIRST_LOGIN_FLOW,
    config: {
      syncMode: 'IMPORT',
      defaultScope: 'openid profile email',
      // Lets a person with several Google accounts pick one every time.
      prompt: 'select_account',
      ...config,
    },
  };
}

// Stands in for Google in tests: a realm whose users sign in on Keycloak's
// plain login page and come back as "Google" accounts. Keycloak calls its
// token endpoint from inside its own container, where it listens on 8080.
async function ensureFakeGoogle(): Promise<Record<string, unknown>> {
  const { status } = await admin(
    'GET',
    `/${FAKE_REALM}`,
    undefined,
    [200, 404],
  );
  if (status === 404) {
    await admin('POST', '', {
      realm: FAKE_REALM,
      displayName: 'Google (giả lập để test)',
      enabled: true,
      registrationEmailAsUsername: true,
      requiredActions: [
        {
          alias: 'VERIFY_PROFILE',
          name: 'Verify Profile',
          providerId: 'VERIFY_PROFILE',
          enabled: false,
          defaultAction: false,
          priority: 90,
          config: {},
        },
      ],
      clients: [
        {
          clientId: FAKE_CLIENT,
          publicClient: false,
          secret: FAKE_SECRET,
          standardFlowEnabled: true,
          directAccessGrantsEnabled: false,
          redirectUris: [],
        },
      ],
    });
    console.log(`Created realm "${FAKE_REALM}".`);
  }
  // One stand-in can serve several realms (a test copy next to legalmate).
  const { data: clients } = await admin<
    { id: string; redirectUris?: string[] }[]
  >('GET', `/${FAKE_REALM}/clients?clientId=${FAKE_CLIENT}`);
  const fakeClient = clients[0];
  const endpoint = `${publicUrl}/realms/${realm}/broker/${IDP_ALIAS}/endpoint`;
  if (!fakeClient.redirectUris?.includes(endpoint)) {
    fakeClient.redirectUris = [...(fakeClient.redirectUris ?? []), endpoint];
    await admin('PUT', `/${FAKE_REALM}/clients/${fakeClient.id}`, fakeClient);
  }
  const inside = `http://localhost:8080/realms/${FAKE_REALM}`;
  return identityProvider('oidc', {
    clientId: FAKE_CLIENT,
    clientSecret: FAKE_SECRET,
    clientAuthMethod: 'client_secret_post',
    authorizationUrl: `${publicUrl}/realms/${FAKE_REALM}/protocol/openid-connect/auth`,
    tokenUrl: `${inside}/protocol/openid-connect/token`,
    userInfoUrl: `${inside}/protocol/openid-connect/userinfo`,
    jwksUrl: `${inside}/protocol/openid-connect/certs`,
    issuer: `${publicUrl}/realms/${FAKE_REALM}`,
    useJwksUrl: 'true',
    validateSignature: 'true',
  });
}

async function main(): Promise<void> {
  const mode = process.argv[2];
  await signIn();

  if (mode === '--off') {
    const { status, data } = await admin<Record<string, unknown>>(
      'GET',
      `/${realm}/identity-provider/instances/${IDP_ALIAS}`,
      undefined,
      [200, 404],
    );
    if (status === 200) {
      await admin('PUT', `/${realm}/identity-provider/instances/${IDP_ALIAS}`, {
        ...data,
        enabled: false,
      });
    }
    console.log('Google sign-in is off (the backend notices within a minute).');
    return;
  }

  let provider: Record<string, unknown>;
  if (mode === '--fake') {
    provider = await ensureFakeGoogle();
  } else if (mode === undefined) {
    provider = identityProvider('google', {
      clientId: env('GOOGLE_CLIENT_ID'),
      clientSecret: env('GOOGLE_CLIENT_SECRET'),
    });
  } else {
    throw new Error('Usage: npm run keycloak:google [-- --fake | -- --off]');
  }

  await ensureFirstLoginFlow();
  await configureClient(await ensureBrowserFlow());
  await upsertIdentityProvider(provider);

  console.log(
    mode === '--fake'
      ? `Google sign-in is on, with realm "${FAKE_REALM}" standing in for Google.`
      : 'Google sign-in is on.',
  );
  console.log(
    `Redirect URI to allow in Google Cloud Console: ${publicUrl}/realms/${realm}/broker/${IDP_ALIAS}/endpoint`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
