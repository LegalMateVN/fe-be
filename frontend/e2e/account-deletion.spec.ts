import { expect, test, type APIRequestContext } from "@playwright/test";

import {
  adminSession,
  API_URL,
  apiLogin,
  deleteUserByEmail,
  STRONG_PASSWORD,
  uniqueSuffix,
  useSession,
} from "./helpers";

// Account deletion is a soft delete: the account is blocked at once, an admin
// can restore it during the grace period, and the purge job removes it after
// that (covered by the backend, not here).
test.describe("account deletion", () => {
  test("a user deletes their own account with a reason and is signed out", async ({
    page,
    request,
  }) => {
    const email = `e2e-self-delete-${uniqueSuffix()}@example.com`;
    await registerUser(request, email);
    await useSession(page, await apiLogin(request, email, STRONG_PASSWORD));

    await page.goto("/profile");
    const section = page.getByTestId("delete-account-section");
    await expect(section).toContainText("bị xoá vĩnh viễn sau 14 ngày");
    await section.getByRole("button", { name: "Xoá tài khoản" }).click();

    const dialog = page.getByRole("alertdialog");
    const reason = "Tôi chuyển sang dùng dịch vụ tư vấn khác";
    await dialog.getByLabel("Mật khẩu").fill(STRONG_PASSWORD);
    await dialog.getByRole("button", { name: "Xoá tài khoản" }).click();
    await expect(dialog).toContainText("Vui lòng chọn lý do xoá tài khoản");

    await dialog.getByRole("radio", { name: "Lý do khác" }).click();
    await dialog.getByRole("button", { name: "Xoá tài khoản" }).click();
    await expect(dialog).toContainText("Vui lòng ghi rõ lý do khác");

    await dialog.getByRole("textbox", { name: "Lý do khác" }).fill(reason);
    await dialog.getByLabel("Mật khẩu").fill("SaiMatKhau1@");
    await dialog.getByRole("button", { name: "Xoá tài khoản" }).click();
    await expect(dialog).toContainText("Mật khẩu không đúng");

    await dialog.getByLabel("Mật khẩu").fill(STRONG_PASSWORD);
    await dialog.getByRole("button", { name: "Xoá tài khoản" }).click();
    await page.waitForURL("**/login");

    // The admin's Deleted list shows the user's own words.
    const deleted = await request.get(`${API_URL}/users`, {
      headers: { Authorization: `Bearer ${adminSession().token}` },
      params: { status: "deleted", search: email },
    });
    const [user] = (await deleted.json()).data;
    expect(user).toMatchObject({ deletionReason: "other", deletionNote: reason });
  });

  test("an admin deletes a signed-in user, who is signed out and can't log back in until restored", async ({
    browser,
    page,
    request,
  }) => {
    const admin = adminSession();
    const email = `e2e-admin-delete-${uniqueSuffix()}@example.com`;
    await registerUser(request, email);
    await useSession(page, admin);

    // The user has the app open while the admin deletes the account.
    const userContext = await browser.newContext();
    const userPage = await userContext.newPage();
    const userSession = await apiLogin(request, email, STRONG_PASSWORD);
    await useSession(userPage, userSession);
    await userPage.goto("/profile");
    await expect(userPage.getByTestId("delete-account-section")).toBeVisible();

    await page.goto("/admin/users");
    await page.getByPlaceholder("Tìm theo tên, email hoặc SĐT...").fill(email);
    const row = page.getByTestId(`user-row-${email}`);
    await row.getByRole("button", { name: "Xoá tài khoản" }).click();

    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("khôi phục trong 14 ngày");
    await dialog.getByRole("button", { name: "Xoá tài khoản" }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toBeHidden();

    await page.getByRole("combobox").filter({ hasText: "Trạng thái" }).click();
    await page.getByRole("option", { name: "Đã xoá" }).click();
    await expect(row).toContainText("Admin xoá");
    await expect(row).toContainText("Xoá vĩnh viễn:");

    // Their token is still unexpired, but the next API call is refused
    // (JwtStrategy, with the "deleted" message rather than "locked") and the
    // app sends them to the login page. (Not checked by logging in again:
    // POST /auth/login allows 5 requests a minute for the whole suite.)
    const staleToken = await request.get(`${API_URL}/users/me`, {
      headers: { Authorization: `Bearer ${userSession.token}` },
    });
    expect(staleToken.status()).toBe(401);
    expect((await staleToken.json()).message).toContain("đã bị xoá");
    // toHaveURL rather than waitForURL: the app's own redirect can abort the
    // reload's navigation, which waitForURL reports as an error.
    await userPage.reload();
    await expect(userPage).toHaveURL(/\/login$/);
    await userContext.close();

    await row.getByRole("button", { name: "Khôi phục tài khoản" }).click();
    await expect(dialog).toContainText("sẽ đăng nhập lại được");
    await dialog.getByRole("button", { name: "Khôi phục" }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toBeHidden();

    // Back in the regular list.
    await page.getByRole("combobox").filter({ hasText: "Đã xoá" }).click();
    await page.getByRole("option", { name: "Tất cả" }).click();
    await expect(row).toContainText("Đang hoạt động");

    await deleteUserByEmail(request, admin, email);
  });
});

async function registerUser(request: APIRequestContext, email: string) {
  const response = await request.post(`${API_URL}/auth/register`, {
    data: {
      acceptTerms: true,
      name: "Người Dùng Kiểm Thử",
      email,
      phone: "0912345678",
      password: STRONG_PASSWORD,
      dateOfBirth: "1995-05-05",
    },
  });
  expect(response.ok()).toBeTruthy();
}
