import { devices, expect, test } from "@playwright/test";

import {
  adminSession,
  API_URL,
  deleteUserByEmail,
  MAILPIT_URL,
  STRONG_PASSWORD,
  uniqueSuffix,
  verificationLink,
} from "./helpers";

// Signing up asks for the email to be confirmed before the first sign-in
// (keycloak-auth.md): Keycloak mails the link, its page confirms and sends
// the user back to the sign-in page. The lawyer side of the same flow runs
// in lawyer-verification.
test.describe("email confirmation at sign-up", () => {
  const email = `e2e-verify-${uniqueSuffix()}@example.com`;

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, adminSession(), email);
  });

  test("a new client confirms the email, then signs in", async ({
    page,
    request,
  }) => {
    await page.goto("/register");
    await page.locator('input[type="text"]').fill("Khách Xác Nhận");
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="tel"]').fill("0912345678");
    await page.locator('input[type="date"]').fill("1995-05-05");
    await page.locator('input[type="password"]').nth(0).fill(STRONG_PASSWORD);
    await page.locator('input[type="password"]').nth(1).fill(STRONG_PASSWORD);
    await page.getByTestId("register-accept-terms").check();
    await page.getByRole("button", { name: "Đăng ký", exact: true }).click();

    const sent = page.getByTestId("verification-email-sent");
    await expect(sent).toContainText("Kiểm tra email của bạn");
    await expect(sent).toContainText(email);
    // The first mail has only just left: no second one for a minute.
    await expect(sent.getByRole("button", { name: /Gửi lại sau/ })).toBeDisabled();

    // Signing in before confirming is refused, with a way to get the mail again.
    await sent.getByRole("link", { name: "Đến trang đăng nhập" }).click();
    await page.waitForURL("**/login");
    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(STRONG_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    const alert = page.locator("form [role=alert]");
    await expect(alert).toContainText("chưa được xác nhận");
    await alert.getByRole("button", { name: "Gửi lại email xác nhận" }).click();
    await expect(alert.getByRole("status")).toContainText("đã gửi lại liên kết");
    await expect(alert.getByRole("button", { name: /Gửi lại sau/ })).toBeDisabled();
    const mails = await request.get(`${MAILPIT_URL}/api/v1/search`, {
      params: { query: `to:"${email}"` },
    });
    expect((await mails.json()).messages).toHaveLength(2);

    // The link: Keycloak's confirm page, then back to the sign-in page.
    await page.goto(await verificationLink(request, email));
    await expect(page.locator("#kc-info-message")).toContainText(email);
    await page.locator("#kc-info-message a").click();
    await page.waitForURL("**/login?verified=1");
    await expect(page.locator("form [role=status]")).toContainText(
      "Email đã được xác nhận",
    );

    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(STRONG_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await page.waitForURL((url) => url.pathname === "/");
  });

  test("a wrong password says nothing about the email", async ({ request }) => {
    // Same answer as for an email with no account: the "not confirmed" and
    // "locked" messages only follow the right password.
    const response = await request.post(`${API_URL}/auth/login`, {
      data: { email, password: "SaiMatKhau1@" },
    });
    expect(response.status()).toBe(401);
    expect((await response.json()).message).toBe(
      "Tài khoản hoặc mật khẩu không chính xác",
    );
  });
});

// Signed up in the mobile app (header X-Client: app), the confirmation page
// doesn't go on to the web: an Android phone or an iPhone gets a button that
// opens the app (keycloak-auth.md, "Xác nhận email từ app"), a computer is
// told to go back to the app. Each link works once, so one account per
// device.
test.describe("email confirmation of an account made in the app", () => {
  const onPhone = `e2e-verify-app-${uniqueSuffix()}@example.com`;
  const onComputer = `e2e-verify-app-pc-${uniqueSuffix()}@example.com`;
  const onIphone = `e2e-verify-app-ios-${uniqueSuffix()}@example.com`;
  // Keycloak's pages follow the browser's language.
  test.use({ locale: "vi-VN" });

  test.beforeAll(async ({ request }) => {
    for (const email of [onPhone, onComputer, onIphone]) {
      const registered = await request.post(`${API_URL}/auth/register`, {
        headers: { "X-Client": "app" },
        data: {
          acceptTerms: true,
          name: "Khách Trên App",
          email,
          phone: "0912345678",
          password: STRONG_PASSWORD,
          dateOfBirth: "1995-05-05",
        },
      });
      expect(registered.ok()).toBe(true);
    }
  });

  test.afterAll(async ({ request }) => {
    for (const email of [onPhone, onComputer, onIphone]) {
      await deleteUserByEmail(request, adminSession(), email);
    }
  });

  test("an Android phone gets a button that opens the app", async ({
    browser,
    request,
  }) => {
    const context = await browser.newContext({
      ...devices["Pixel 7"],
      locale: "vi-VN",
    });
    const page = await context.newPage();
    const link = await verificationLink(request, onPhone);
    const keycloak = new URL(link).origin;

    await page.goto(link);
    await page.locator("#kc-info-message a").click();
    const open = page.getByRole("link", { name: "Mở ứng dụng LegalMateVN" });
    await expect(open).toBeVisible();
    const href = (await open.getAttribute("href")) ?? "";
    expect(href).toMatch(
      /^intent:\/\/login\?verified=1&app=1#Intent;scheme=legalmate;package=vn\.legalmate\.legalmate;/,
    );
    // Without the app, the phone's browser goes on to the web's sign-in page.
    const fallback = decodeURIComponent(
      href.match(/S\.browser_fallback_url=([^;]*)/)?.[1] ?? "",
    );
    expect(fallback).toMatch(/\/login\?verified=1&app=1$/);
    await expect(page.getByText("Hãy quay lại ứng dụng")).toBeHidden();

    // Unlike a sign-up on the web, the page stays where it is.
    await page.waitForTimeout(3_000);
    expect(new URL(page.url()).origin).toBe(keycloak);
    await context.close();
  });

  test("an iPhone gets a button that opens the app", async ({
    browser,
    request,
  }) => {
    const context = await browser.newContext({
      ...devices["iPhone 15"],
      locale: "vi-VN",
    });
    const page = await context.newPage();
    const link = await verificationLink(request, onIphone);
    const keycloak = new URL(link).origin;

    await page.goto(link);
    await page.locator("#kc-info-message a").click();
    const open = page.getByRole("link", { name: "Mở ứng dụng LegalMateVN" });
    await expect(open).toBeVisible();
    // iOS has no intent: the app's own scheme, straight.
    expect(await open.getAttribute("href")).toBe(
      "legalmate://login?verified=1&app=1",
    );
    await expect(page.getByText("Hãy quay lại ứng dụng")).toBeHidden();

    await page.waitForTimeout(3_000);
    expect(new URL(page.url()).origin).toBe(keycloak);
    await context.close();
  });

  test("a computer is told to go back to the app", async ({
    page,
    request,
  }) => {
    const link = await verificationLink(request, onComputer);
    const keycloak = new URL(link).origin;

    await page.goto(link);
    await page.locator("#kc-info-message a").click();
    await expect(page.locator("#kc-info-message")).toContainText(
      "Hãy quay lại ứng dụng LegalMateVN trên điện thoại để đăng nhập.",
    );
    await expect(
      page.getByRole("link", { name: "Mở ứng dụng LegalMateVN" }),
    ).toBeHidden();

    await page.waitForTimeout(3_000);
    expect(new URL(page.url()).origin).toBe(keycloak);
  });
});
