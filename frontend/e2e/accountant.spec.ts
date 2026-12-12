import { expect, test } from "@playwright/test";

import {
  ACCOUNTANT,
  accountantSession,
  adminSession,
  API_URL,
  userSession,
  useSession,
} from "./helpers";

// The accountant (phase2-data-model.md, "Kế toán"): signs in on the admin's
// page, works only on the money screens, and is the only one who moves
// money by hand. The admin keeps seeing all of it, read-only. The shared
// accountant session is never signed in again here: a second web sign-in
// would end it for the specs that follow (one session per device kind).
test.describe("the accountant", () => {
  test("works on the money screens only", async ({ page }) => {
    await useSession(page, accountantSession());
    await page.goto("/admin/finance");

    for (const name of ["Tài chính", "Hóa đơn", "Rút tiền"]) {
      await expect(page.getByRole("link", { name })).toBeVisible();
    }
    for (const name of ["Tổng quan", "Người dùng", "Luật sư"]) {
      await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
    }
    await expect(page.getByText("Khu vực kế toán")).toBeVisible();

    // An admin page (an old link, a typed address) and the public site
    // both lead back to the finance page.
    for (const path of ["/admin/users", "/admin/dashboard", "/"]) {
      await page.goto(path);
      await page.waitForURL("**/admin/finance");
    }
    await page.goto("/profile");
    await page.waitForURL("**/admin/account");
    // Staff accounts aren't deleted from the account page.
    await expect(page.getByRole("button", { name: /xoá tài khoản/i })).toHaveCount(0);

    // The payout queue is theirs to work (withdrawal.spec.ts pays and
    // refuses from it).
    await page.goto("/admin/withdrawals");
    await expect(
      page.getByText("Chuyển khoản tại ngân hàng rồi đánh dấu đã chuyển"),
    ).toBeVisible();
    await expect(page.getByText("quản trị viên chỉ theo dõi")).toHaveCount(0);
  });

  test("is refused on the clients' sign-in page", async ({ page }) => {
    // Refused after the password and before any session is made, so the
    // shared session survives this.
    await page.goto("/login");
    await page.getByLabel("Email").fill(ACCOUNTANT.email);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(ACCOUNTANT.password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "vui lòng đăng nhập ở trang quản trị" }),
    ).toBeVisible();
  });

  test("is the only one who moves money; the admin only looks", async ({
    page,
    request,
  }) => {
    const admin = adminSession();
    const accountant = accountantSession();
    const user = userSession();
    const as = (token: string) => ({ Authorization: `Bearer ${token}` });

    // The admin can read the wallet but not adjust it.
    const wallet = await request.get(
      `${API_URL}/admin/wallets/users/${user.user.id}`,
      { headers: as(admin.token) },
    );
    expect(wallet.ok()).toBe(true);
    const adjusted = await request.post(
      `${API_URL}/admin/wallets/users/${user.user.id}/adjustments`,
      {
        headers: as(admin.token),
        data: { amount: 1_000, note: "Không được phép" },
      },
    );
    expect(adjusted.status()).toBe(403);

    // The accountant has no user list, only the wallet search.
    const users = await request.get(`${API_URL}/users`, {
      headers: as(accountant.token),
    });
    expect(users.status()).toBe(403);
    const owners = await request.get(`${API_URL}/admin/wallets/owners`, {
      headers: as(accountant.token),
      params: { search: user.user.email },
    });
    expect(owners.ok()).toBe(true);
    expect((await owners.json()).data).toEqual([
      expect.objectContaining({ id: user.user.id, email: user.user.email }),
    ]);

    // Staff accounts are neither listed among users nor deletable.
    const listed = await request.get(`${API_URL}/users`, {
      headers: as(admin.token),
      params: { search: ACCOUNTANT.email },
    });
    expect((await listed.json()).data).toEqual([]);
    const deleted = await request.delete(
      `${API_URL}/users/${accountant.user.id}`,
      { headers: as(admin.token) },
    );
    expect(deleted.status()).toBe(403);

    // The admin's payout queue and finance page carry no actions.
    await useSession(page, admin);
    await page.goto("/admin/withdrawals");
    await expect(page.getByText("quản trị viên chỉ theo dõi")).toBeVisible();
    await expect(page.getByRole("button", { name: "Đã chuyển" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Từ chối" })).toHaveCount(0);
    await page.goto("/admin/finance");
    await expect(page.getByTestId("finance-balance-check")).toBeVisible();
    await expect(page.getByRole("button", { name: "Điều chỉnh ví" })).toHaveCount(0);
  });
});
