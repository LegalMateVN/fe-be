import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import {
  adminSession,
  API_URL,
  apiLogin,
  deleteUserByEmail,
  MAILPIT_URL,
  STRONG_PASSWORD,
  uniqueSuffix,
} from "./helpers";

// Sign in with Google (keycloak-auth.md, "Đăng nhập bằng Google"), end to
// end through Keycloak. Google itself can't be driven by a test, so the
// realm "fake-google" stands in for it:
//
//   cd ../backend && npm run keycloak:google -- --fake
//
// Skipped when Google sign-in is off. The "Google" accounts are made here
// with Keycloak's Admin API (E2E_KEYCLOAK_URL, admin / admin by default).
const KEYCLOAK_URL = process.env.E2E_KEYCLOAK_URL ?? "http://localhost:8080";
const KEYCLOAK_ADMIN = {
  username: process.env.E2E_KEYCLOAK_ADMIN ?? "admin",
  password: process.env.E2E_KEYCLOAK_ADMIN_PASSWORD ?? "admin",
};
const FAKE_REALM = "fake-google";
const GOOGLE_PASSWORD = "google-pass-123";

test.describe("sign in with Google", () => {
  const fakeGoogleUsers: string[] = [];
  const accounts: string[] = [];

  test.beforeAll(async ({ request }) => {
    const config = await request.get(`${API_URL}/auth/google`);
    test.skip(
      !(await config.json()).data?.enabled,
      "Google sign-in is off: npm run keycloak:google -- --fake",
    );
  });

  test.afterAll(async ({ request }) => {
    for (const email of accounts) {
      await deleteUserByEmail(request, adminSession(), email);
    }
    const token = await keycloakAdminToken(request);
    for (const id of fakeGoogleUsers) {
      await request.delete(`${KEYCLOAK_URL}/admin/realms/${FAKE_REALM}/users/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  });

  // A "Google" account for this email in the stand-in realm.
  async function googleAccount(request: APIRequestContext, email: string) {
    const token = await keycloakAdminToken(request);
    const response = await request.post(
      `${KEYCLOAK_URL}/admin/realms/${FAKE_REALM}/users`,
      {
        headers: { Authorization: `Bearer ${token}` },
        data: {
          username: email,
          email,
          emailVerified: true,
          firstName: "Hoa",
          lastName: "Google",
          enabled: true,
          credentials: [{ type: "password", value: GOOGLE_PASSWORD, temporary: false }],
        },
      },
    );
    expect(response.status()).toBe(201);
    fakeGoogleUsers.push(response.headers().location.split("/").pop()!);
  }

  // The button on /login, then the stand-in's own sign-in page — unless
  // this browser is still signed in there, like at Google.
  async function continueWithGoogle(page: Page, email: string) {
    await page.goto("/login");
    await page.getByRole("button", { name: "Tiếp tục với Google" }).click();
    await page.waitForURL(/realms\/fake-google|localhost:8080\/realms\/legalmate|\/auth\/google\/callback/);
    if (!page.url().includes(`/realms/${FAKE_REALM}/`)) return;
    await page.locator("#username").fill(email);
    await page.locator("#password").fill(GOOGLE_PASSWORD);
    await page.locator("#kc-login").click();
  }

  async function registerWithPassword(
    request: APIRequestContext,
    email: string,
    path = "/auth/register",
  ) {
    const response = await request.post(`${API_URL}${path}`, {
      data: {
        acceptTerms: true,
        name: "Nguyễn Mật Khẩu",
        email,
        phone: "0912345678",
        password: STRONG_PASSWORD,
        dateOfBirth: "1995-05-05",
      },
    });
    expect(response.ok()).toBeTruthy();
    accounts.push(email);
    // Confirms the email the way a person would (Mailpit).
    await apiLogin(request, email, STRONG_PASSWORD);
  }

  test("a first sign-in makes the account at once, without a password", async ({
    page,
    request,
  }) => {
    const email = `e2e-google-new-${uniqueSuffix()}@example.com`;
    await googleAccount(request, email);
    accounts.push(email);

    await page.goto("/login");
    await expect(page.getByTestId("google-sign-in")).toContainText(
      "Tiếp tục với Google là bạn đồng ý với Điều khoản sử dụng",
    );
    await continueWithGoogle(page, email);
    await page.waitForURL((url) => url.pathname === "/");

    // Name and email from Google, nothing else yet; the profile saves
    // without a phone or a birth date.
    await page.goto("/profile");
    await expect(page.locator("#profile-name")).toHaveValue("Hoa Google");
    await expect(page.locator("#profile-phone")).toHaveValue("");
    await page.locator("#profile-name").fill("Hoa Google Mới");
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(page.getByText("Cập nhật thông tin thành công.")).toBeVisible();

    // No password: no change form, a way to set one, deletion by code.
    await page.goto("/profile");
    await expect(page.getByTestId("google-section")).toContainText("đã liên kết với Google");
    await expect(page.getByTestId("google-section").getByRole("button", { name: "Huỷ liên kết Google" })).toBeDisabled();
    await expect(page.getByTestId("set-password-section")).toBeVisible();
    await expect(page.getByLabel("Mật khẩu hiện tại")).toHaveCount(0);

    await page
      .getByTestId("delete-account-section")
      .getByRole("button", { name: "Xoá tài khoản" })
      .click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByLabel("Mật khẩu")).toHaveCount(0);
    await dialog.getByRole("radio", { name: "Không còn nhu cầu sử dụng" }).click();
    await dialog.getByRole("button", { name: "Gửi mã" }).click();
    await expect(dialog).toContainText("Đã gửi mã tới");
    await dialog.getByLabel("Mã xác nhận gửi qua email").fill("000000");
    await dialog.getByRole("button", { name: "Xoá tài khoản" }).click();
    const code = await deletionCode(request, email);
    if (code !== "000000") await expect(dialog).toContainText("còn 4 lần thử");
    await dialog.getByLabel("Mã xác nhận gửi qua email").fill(code);
    await dialog.getByRole("button", { name: "Xoá tài khoản" }).click();
    await page.waitForURL("**/login");

    // Google again: the account is gone, and says so.
    await continueWithGoogle(page, email);
    await expect(page.getByTestId("google-error")).toContainText("đã bị xoá");
  });

  test("an email that already has an account is linked only after its password", async ({
    page,
    request,
  }) => {
    const email = `e2e-google-link-${uniqueSuffix()}@example.com`;
    await registerWithPassword(request, email);
    await googleAccount(request, email);

    // Changing one's mind on the first page leads back to LegalMateVN.
    await continueWithGoogle(page, email);
    await expect(page.getByText("Email này đã có tài khoản")).toBeVisible();
    await page.getByRole("link", { name: "Huỷ, quay về LegalMateVN" }).click();
    await page.waitForURL("**/login");

    await continueWithGoogle(page, email);
    await page.getByRole("button", { name: "Liên kết Google" }).click();
    await expect(page.getByRole("heading", { name: "Nhập mật khẩu LegalMateVN" })).toBeVisible();
    await expect(page.locator("#username")).toHaveValue(email);
    await expect(page.locator("#username")).toHaveAttribute("readonly", "");
    await page.locator("#password").fill("SaiMatKhau1@");
    await page.getByRole("button", { name: "Xác nhận và liên kết" }).click();
    await expect(page.getByText("Mật khẩu không đúng.")).toBeVisible();

    await page.locator("#password").fill(STRONG_PASSWORD);
    await page.getByRole("button", { name: "Xác nhận và liên kết" }).click();
    await page.waitForURL((url) => url.pathname === "/");

    // Both ways in now: the password form stays, Google can be unlinked.
    await page.goto("/profile");
    await expect(page.getByLabel("Mật khẩu hiện tại")).toBeVisible();
    const google = page.getByTestId("google-section");
    await expect(google).toContainText("đã liên kết với Google");
    // Asked to confirm first; cancelling leaves the link alone.
    await google.getByRole("button", { name: "Huỷ liên kết Google" }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText("chỉ đăng nhập được bằng email và mật khẩu");
    await confirm.getByRole("button", { name: "Hủy" }).click();
    await expect(google).toContainText("đã liên kết với Google");
    await google.getByRole("button", { name: "Huỷ liên kết Google" }).click();
    await confirm.getByRole("button", { name: "Huỷ liên kết", exact: true }).click();
    await expect(confirm).toBeHidden();
    await expect(google).toContainText("Chưa liên kết");
  });

  test("a lawyer's account is sent to its own sign-in page and not linked", async ({
    page,
    request,
  }) => {
    const email = `e2e-google-lawyer-${uniqueSuffix()}@example.com`;
    await registerWithPassword(request, email, "/auth/register-lawyer");
    await googleAccount(request, email);

    await continueWithGoogle(page, email);
    await page.getByRole("button", { name: "Liên kết Google" }).click();
    await page.locator("#password").fill(STRONG_PASSWORD);
    await page.getByRole("button", { name: "Xác nhận và liên kết" }).click();

    await expect(page.getByTestId("google-error")).toContainText("tài khoản luật sư");
    await expect(page.getByRole("link", { name: "Đi tới trang đăng nhập luật sư" })).toBeVisible();
    // Unlinked again: Keycloak asks to link the next time too.
    await continueWithGoogle(page, email);
    await expect(page.getByText("Email này đã có tài khoản")).toBeVisible();
  });

  test("a callback that this browser didn't start is refused", async ({ page }) => {
    await page.goto("/auth/google/callback?code=stolen&state=not-mine");
    await expect(page.getByTestId("google-error")).toContainText("không hợp lệ");
    await page.getByRole("link", { name: "Về trang đăng nhập" }).click();
    await page.waitForURL("**/login");
  });
});

async function keycloakAdminToken(request: APIRequestContext): Promise<string> {
  const response = await request.post(
    `${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`,
    {
      form: {
        client_id: "admin-cli",
        grant_type: "password",
        username: KEYCLOAK_ADMIN.username,
        password: KEYCLOAK_ADMIN.password,
      },
    },
  );
  return (await response.json()).access_token;
}

// The code of the newest account-deletion mail to this address (the
// backend's SMTP, Mailpit locally).
async function deletionCode(request: APIRequestContext, email: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const search = await request.get(`${MAILPIT_URL}/api/v1/search`, {
      params: { query: `to:"${email}" subject:"xoá tài khoản"` },
    });
    const [newest] = (await search.json()).messages ?? [];
    const code = (newest?.Subject as string | undefined)?.match(/\d{6}$/)?.[0];
    if (code) return code;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No deletion code mailed to ${email}`);
}
