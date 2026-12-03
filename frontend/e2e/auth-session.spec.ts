import { expect, test, type APIRequestContext } from "@playwright/test";

import {
  adminSession,
  API_URL,
  apiLogin,
  deleteUserByEmail,
  MAILPIT_URL,
  REFRESH_COOKIE,
  STRONG_PASSWORD,
  uniqueSuffix,
  useSession,
} from "./helpers";

// Sign-in sessions (keycloak-auth.md, "Phiên đăng nhập"): a 15-minute access
// token renewed from a refresh token, one Keycloak session per device, and
// a real sign-out. The web app keeps the refresh token in an HttpOnly
// cookie and the access token in memory only.

const NEW_PASSWORD = "NewStrongPass456@";

async function refresh(request: APIRequestContext, refreshToken: string) {
  return request.post(`${API_URL}/auth/refresh`, {
    data: { refresh_token: refreshToken },
  });
}

async function me(request: APIRequestContext, token: string) {
  return request.get(`${API_URL}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

async function register(request: APIRequestContext, email: string) {
  const response = await request.post(`${API_URL}/auth/register`, {
    data: {
      acceptTerms: true,
      name: "Khách Phiên Đăng Nhập",
      email,
      phone: "0912345678",
      password: STRONG_PASSWORD,
      dateOfBirth: "1995-05-05",
    },
  });
  expect(response.ok()).toBeTruthy();
}

// The link of the newest forgot-password mail to this address.
async function resetLink(request: APIRequestContext, email: string) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const search = await request.get(`${MAILPIT_URL}/api/v1/search`, {
      params: { query: `to:"${email}"` },
    });
    for (const message of (await search.json()).messages ?? []) {
      const body = await request.get(
        `${MAILPIT_URL}/api/v1/message/${message.ID}`,
      );
      const html: string = (await body.json()).HTML;
      const token = html.match(/reset-password\?token=([0-9a-f]+)/)?.[1];
      if (token) return token;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No reset mail for ${email}`);
}

test.describe("sign-in sessions", () => {
  const email = `e2e-session-${uniqueSuffix()}@example.com`;
  let password = STRONG_PASSWORD;

  test.beforeAll(async ({ request }) => {
    test.setTimeout(90_000); // apiLogin may wait out the login throttle
    await register(request, email);
    await apiLogin(request, email, password); // confirms the email
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, adminSession(), email);
  });

  test("login → refresh → logout, then the refresh token is dead", async ({
    request,
  }) => {
    const session = await apiLogin(request, email, password);

    const refreshed = await refresh(request, session.refreshToken);
    expect(refreshed.status()).toBe(200);
    const body = (await refreshed.json()).data;
    expect(body.expires_in).toBe(900);
    expect(body.refresh_expires_in).toBeGreaterThan(29 * 24 * 3600);
    expect(body.user.email).toBe(email);
    expect((await me(request, body.access_token)).status()).toBe(200);

    const logout = await request.post(`${API_URL}/auth/logout`, {
      data: { refresh_token: session.refreshToken },
    });
    expect(logout.status()).toBe(200);

    const after = await refresh(request, session.refreshToken);
    expect(after.status()).toBe(401);
    expect((await after.json()).message).toContain("hết hạn");
    // Signing out twice is fine.
    expect(
      (
        await request.post(`${API_URL}/auth/logout`, {
          data: { refresh_token: session.refreshToken },
        })
      ).status(),
    ).toBe(200);
  });

  test("signing one device out leaves the others signed in", async ({
    request,
  }) => {
    const web = await apiLogin(request, email, password);
    const phone = await apiLogin(request, email, password);

    await request.post(`${API_URL}/auth/logout`, {
      data: { refresh_token: web.refreshToken },
    });

    expect((await refresh(request, web.refreshToken)).status()).toBe(401);
    expect((await refresh(request, phone.refreshToken)).status()).toBe(200);
  });

  test("a locked account can't refresh, and works again once unlocked", async ({
    request,
  }) => {
    const session = await apiLogin(request, email, password);
    const admin = { Authorization: `Bearer ${adminSession().token}` };

    await request.patch(`${API_URL}/users/${session.user.id}`, {
      headers: admin,
      data: { isActive: false },
    });
    try {
      const locked = await refresh(request, session.refreshToken);
      expect(locked.status()).toBe(401);
      expect((await locked.json()).message).toContain("khóa");
    } finally {
      await request.patch(`${API_URL}/users/${session.user.id}`, {
        headers: admin,
        data: { isActive: true },
      });
    }
    // Refusing it ended the session too: a lock is a sign-out.
    expect((await refresh(request, session.refreshToken)).status()).toBe(401);
    expect(
      (await refresh(request, (await apiLogin(request, email, password)).refreshToken)).status(),
    ).toBe(200);
  });

  test("changing the password keeps this device and signs the others out", async ({
    request,
  }) => {
    test.setTimeout(90_000);
    const current = await apiLogin(request, email, password);
    const other = await apiLogin(request, email, password);

    const changed = await request.patch(`${API_URL}/users/me/password`, {
      headers: { Authorization: `Bearer ${current.token}` },
      data: { currentPassword: password, newPassword: NEW_PASSWORD },
    });
    expect(changed.status()).toBe(200);
    password = NEW_PASSWORD;

    expect((await refresh(request, current.refreshToken)).status()).toBe(200);
    expect((await refresh(request, other.refreshToken)).status()).toBe(401);
  });

  test("resetting a forgotten password signs every device out", async ({
    request,
  }) => {
    test.setTimeout(90_000);
    const first = await apiLogin(request, email, password);
    const second = await apiLogin(request, email, password);

    const forgot = await request.post(`${API_URL}/auth/forgot-password`, {
      data: { email },
    });
    expect(forgot.ok()).toBeTruthy();
    const reset = await request.post(`${API_URL}/auth/reset-password`, {
      data: { token: await resetLink(request, email), newPassword: STRONG_PASSWORD },
    });
    expect(reset.ok()).toBeTruthy();
    password = STRONG_PASSWORD;

    expect((await refresh(request, first.refreshToken)).status()).toBe(401);
    expect((await refresh(request, second.refreshToken)).status()).toBe(401);
  });

  test.describe("in the browser", () => {
    test("keeps the refresh token in an HttpOnly cookie and no token in storage", async ({
      page,
    }) => {
      await page.goto("/login");
      await page.locator("#login-email").fill(email);
      await page.locator("#login-password").fill(password);
      await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await page.waitForURL((url) => url.pathname === "/");

      const cookie = (await page.context().cookies(`${API_URL}/auth/refresh`)).find(
        (c) => c.name === REFRESH_COOKIE,
      );
      expect(cookie).toMatchObject({
        httpOnly: true,
        secure: true,
        sameSite: "Strict",
        path: "/auth",
      });
      const stored = await page.evaluate(() =>
        window.localStorage.getItem("auth-storage"),
      );
      expect(stored).toContain(email);
      expect(stored).not.toContain("eyJ"); // no JWT of any kind
      expect(await page.evaluate(() => document.cookie)).not.toContain(
        REFRESH_COOKIE,
      );

      // A reload has no access token left: it comes back from the cookie.
      const refreshed = page.waitForResponse(
        (response) =>
          response.url().endsWith("/auth/refresh") && response.status() === 200,
      );
      await page.goto("/profile");
      await refreshed;
      await expect(page).toHaveURL(/\/profile$/);
      await expect(page.locator("main")).toContainText(email);
    });

    test("renews a token the backend turned down and retries the request", async ({
      page,
      request,
    }) => {
      const session = await apiLogin(request, email, password);
      await useSession(page, session);

      // The first /users/me sent with a token answers 401, as an expired
      // token would — after the page already had its token from the load.
      let refused = false;
      await page.route(`${API_URL}/users/me`, async (route) => {
        if (refused || !route.request().headers().authorization) {
          return route.continue();
        }
        refused = true;
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({ data: null, statusCode: 401, message: "x" }),
        });
      });
      const refreshes: string[] = [];
      page.on("request", (r) => {
        if (r.url().endsWith("/auth/refresh")) refreshes.push(r.url());
      });

      const retried = page.waitForResponse(
        (response) =>
          response.url() === `${API_URL}/users/me` && response.status() === 200,
      );
      await page.goto("/profile");
      await retried;
      expect(refused).toBe(true);
      // Once on load, once for the refused request.
      expect(refreshes).toHaveLength(2);
      await page.unrouteAll({ behavior: "ignoreErrors" });
    });

    test("signing out in one tab signs every tab out and kills the session", async ({
      page,
      context,
      request,
    }) => {
      const session = await apiLogin(request, email, password);
      await useSession(page, session);
      await page.goto("/profile");
      await expect(page.locator("main")).toContainText(email);

      const other = await context.newPage();
      await other.goto("/profile");
      await expect(other.locator("main")).toContainText(email);

      await page.getByRole("button", { name: session.user.name }).click();
      await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Đăng xuất" }).click();
      await page.waitForURL((url) => url.pathname !== "/profile");

      // The other tab hears it and leaves the page that needs login.
      await other.waitForURL((url) => url.pathname === "/login");
      expect(
        (await context.cookies(`${API_URL}/auth/refresh`)).find(
          (c) => c.name === REFRESH_COOKIE,
        ),
      ).toBeUndefined();
      expect((await refresh(request, session.refreshToken)).status()).toBe(401);
    });

    test("signing in in one tab signs the other tabs in", async ({
      page,
      context,
    }) => {
      const other = await context.newPage();
      await other.goto("/");
      await expect(other.getByRole("link", { name: "Đăng nhập" }).first()).toBeVisible();

      await page.goto("/login");
      await page.locator("#login-email").fill(email);
      await page.locator("#login-password").fill(password);
      await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await page.waitForURL((url) => url.pathname === "/");

      // No reload: the token came over the BroadcastChannel.
      await expect(
        other.getByRole("button", { name: "Khách Phiên Đăng Nhập" }),
      ).toBeVisible();
      await other.goto("/profile");
      await expect(other.locator("main")).toContainText(email);
    });

    // One web session per account (keycloak-auth.md, "Một phiên cho mỗi
    // loại thiết bị"): a second browser signing in ends the first one's
    // session, in all its tabs, and says why; the app keeps its own.
    test("signing in on another browser signs this one out, saying why", async ({
      page,
      context,
      browser,
      request,
    }) => {
      const signInHere = async (target: typeof page) => {
        await target.goto("/login");
        await target.locator("#login-email").fill(email);
        await target.locator("#login-password").fill(password);
        await target.getByRole("button", { name: "Đăng nhập", exact: true }).click();
        await target.waitForURL((url) => url.pathname === "/");
      };
      // The phone: the backend knows the app by this header.
      const phone = await request.post(`${API_URL}/auth/login`, {
        headers: { "X-Client": "app" },
        data: { email, password },
      });
      expect(phone.ok()).toBeTruthy();
      const phoneRefresh = (await phone.json()).data.refresh_token as string;

      await signInHere(page);
      await page.goto("/profile");
      await expect(page.locator("main")).toContainText(email);
      const otherTab = await context.newPage();
      await otherTab.goto("/profile");
      await expect(otherTab.locator("main")).toContainText(email);

      const secondBrowser = await browser.newContext();
      try {
        await signInHere(await secondBrowser.newPage());

        // Coming back to the tab is enough: it checks its session at once.
        await page.evaluate(() =>
          document.dispatchEvent(new Event("visibilitychange")),
        );
        // Both tabs say why, in a dialog over the page.
        for (const tab of [page, otherTab]) {
          const dialog = tab.getByRole("alertdialog");
          await expect(dialog).toContainText("Bạn đã bị đăng xuất");
          await expect(dialog).toContainText("vừa đăng nhập trên thiết bị khác");
        }
        // Only its button closes it, and leads to the sign-in page.
        await page.keyboard.press("Escape");
        await expect(page.getByRole("alertdialog")).toBeVisible();
        await page.getByRole("button", { name: "Đăng nhập lại" }).click();
        await page.waitForURL((url) => url.pathname === "/login");
        await expect(page.getByRole("alertdialog")).toHaveCount(0);
        // The sign-in form does not say it a second time.
        await expect(page.locator("form")).not.toContainText("thiết bị khác");

        expect((await refresh(request, phoneRefresh)).status()).toBe(200);
      } finally {
        await secondBrowser.close();
      }
    });
  });
});
