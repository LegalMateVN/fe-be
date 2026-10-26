import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import {
  adminSession,
  API_URL,
  deleteUserByEmail,
  STRONG_PASSWORD,
  uniqueSuffix,
  useSession,
} from "./helpers";

// The admin finance screen and the forced delete (phase2-data-model.md §6,
// §7). The forced delete needs an account that still holds money, so this
// registers one of its own instead of using the shared user.
const vnd = (amount: number) => new Intl.NumberFormat("vi-VN").format(amount);

test.describe("admin finance", () => {
  test("shows where the money is and says whether the books agree", async ({
    page,
  }) => {
    await useSession(page, adminSession());
    await page.goto("/admin/finance");

    for (const testId of [
      "finance-owner-balance",
      "finance-escrow",
      "finance-revenue",
      "finance-pending-withdrawals",
    ]) {
      await expect(page.getByTestId(testId)).toContainText("₫");
    }
    // The §6 invariant is reported either way, never hidden.
    await expect(page.getByTestId("finance-balance-check")).toBeVisible();

    // The ledger lists real rows and the type filter narrows them.
    const ledger = page.getByTestId("finance-ledger");
    await expect(ledger.getByRole("row")).not.toHaveCount(0);
    await page.getByRole("combobox").click();
    await page
      .getByRole("option", { name: "Điều chỉnh bởi quản trị viên" })
      .click();
    const rows = page.getByTestId("finance-ledger").getByRole("row");
    await expect(rows).not.toHaveCount(0);
    await expect(rows.nth(1)).toContainText("Điều chỉnh bởi quản trị viên");
  });

  test("deletes an account that still holds money and records the refund", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const email = `e2e-force-${uniqueSuffix()}@example.com`;
    await registerUser(request, email);

    try {
      await useSession(page, adminSession());
      await creditWallet(page, email, 250_000);

      // A plain delete is refused, and the dialog says why.
      const row = page.getByTestId(`user-row-${email}`);
      await row.getByRole("button", { name: "Xoá tài khoản" }).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Xoá tài khoản" })
        .click();
      const blocked = page.getByRole("dialog");
      await expect(blocked).toContainText("Chưa thể xoá tài khoản này");
      await expect(blocked).toContainText("Ví vẫn còn tiền");
      await expect(blocked).toContainText(vnd(250_000));

      // Forcing it writes the balance out and deletes the account.
      await blocked
        .getByLabel("Đã hoàn tiền cho người dùng bằng cách nào?")
        .fill("Chuyển khoản tay 250.000đ ngày 26/10");
      await blocked
        .getByRole("button", { name: "Xoá và ghi hoàn số dư" })
        .click();
      await expect(blocked).toBeHidden();
      await expect(page.getByTestId("users-notice")).toContainText(
        vnd(250_000),
      );

      // It shows up in the deleted list as already written out.
      // Status is the first of the page's two filters (status, role).
      await page.getByRole("combobox").first().click();
      await page.getByRole("option", { name: "Đã xoá" }).click();
      await expect(
        page.getByTestId(`user-row-${email}`),
      ).toContainText("Đã hoàn số dư");

      // And the ledger carries the reason the admin typed.
      await page.goto("/admin/finance");
      await expect(page.getByTestId("finance-ledger")).toContainText(
        "Chuyển khoản tay 250.000đ ngày 26/10",
      );
    } finally {
      await deleteUserByEmail(request, adminSession(), email);
    }
  });
});

async function registerUser(request: APIRequestContext, email: string) {
  const response = await request.post(`${API_URL}/auth/register`, {
    data: {
      name: "Người Dùng Xoá Cưỡng Bức",
      email,
      phone: "0912345678",
      password: STRONG_PASSWORD,
      dateOfBirth: "1995-01-01",
    },
  });
  if (!response.ok()) {
    throw new Error(`register: HTTP ${response.status()}`);
  }
}

// Through the admin's wallet dialog, the only way to put money in a wallet
// without paying a gateway.
async function creditWallet(page: Page, email: string, amount: number) {
  await page.goto("/admin/users");
  await page.getByPlaceholder("Tìm theo tên, email hoặc SĐT...").fill(email);
  await page
    .getByTestId(`user-row-${email}`)
    .getByRole("button", { name: "Điều chỉnh ví" })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Số tiền (VND)").fill(String(amount));
  await dialog
    .getByLabel("Lý do (người dùng sẽ thấy)")
    .fill("Nạp tiền thử nghiệm cho e2e tài chính");
  await dialog.getByRole("button", { name: "Xác nhận" }).click();
  await expect(dialog).toBeHidden();
}
