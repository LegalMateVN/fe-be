import { expect, test } from "@playwright/test";

import { adminSession, userSession, useSession } from "./helpers";

// The wallet through the UI: an admin credits and debits the shared user's
// wallet by hand (the only way money gets in before top-ups exist), and the
// user sees the balance and both entries in their history.
test("an admin adjusts a user's wallet and the user sees it in their history", async ({
  browser,
}) => {
  const user = userSession();

  const adminPage = await (await browser.newContext()).newPage();
  await useSession(adminPage, adminSession());
  await adminPage.goto("/admin/users");
  await adminPage
    .getByPlaceholder("Tìm theo tên, email hoặc SĐT...")
    .fill(user.user.email);
  const openDialog = () =>
    adminPage
      .getByTestId(`user-row-${user.user.email}`)
      .getByRole("button", { name: "Điều chỉnh ví" })
      .click();
  const dialog = adminPage.getByRole("dialog");
  const notice = adminPage.getByTestId("users-notice");

  await openDialog();
  await expect(dialog.getByTestId("admin-wallet-balance")).toContainText("0");

  // Validation before anything is sent.
  await dialog.getByRole("button", { name: "Xác nhận" }).click();
  await expect(dialog).toContainText("Nhập số tiền nguyên");

  // A successful adjustment closes the dialog and is confirmed on the page.
  await dialog.getByLabel("Số tiền (VND)").fill("500000");
  await dialog.getByLabel("Lý do (người dùng sẽ thấy)").fill("Nạp tiền thử nghiệm");
  await dialog.getByRole("button", { name: "Xác nhận" }).click();
  await expect(dialog).toBeHidden();
  await expect(notice).toContainText(user.user.email);
  await expect(notice).toContainText("Số dư mới: 500.000");

  // Can't take more than there is; the dialog stays open on an error.
  await openDialog();
  await expect(notice).toBeHidden();
  await expect(dialog.getByTestId("admin-wallet-balance")).toContainText("500.000");
  await dialog.getByRole("radio", { name: "Trừ tiền" }).click();
  await dialog.getByLabel("Số tiền (VND)").fill("600000");
  await dialog.getByLabel("Lý do (người dùng sẽ thấy)").fill("Thu hồi");
  await dialog.getByRole("button", { name: "Xác nhận" }).click();
  await expect(dialog).toContainText("Số dư không đủ");

  await dialog.getByLabel("Số tiền (VND)").fill("200000");
  await dialog.getByRole("button", { name: "Xác nhận" }).click();
  await expect(dialog).toBeHidden();
  await expect(notice).toContainText("Số dư mới: 300.000");
  await adminPage.context().close();

  // The user reaches the wallet from the account menu.
  const userPage = await (await browser.newContext()).newPage();
  await useSession(userPage, user);
  await userPage.goto("/");
  await userPage.getByRole("button", { name: user.user.name }).click();
  await userPage.getByRole("menuitem", { name: "Ví của tôi" }).click();
  await userPage.waitForURL("**/wallet");

  await expect(userPage.getByTestId("wallet-balance")).toContainText("300.000");
  const history = userPage.getByTestId("wallet-history").getByRole("listitem");
  await expect(history).toHaveCount(2);
  await expect(history.nth(0)).toContainText("Điều chỉnh bởi quản trị viên");
  await expect(history.nth(0)).toContainText("Thu hồi");
  await expect(history.nth(0)).toContainText("−200.000");
  await expect(history.nth(1)).toContainText("Nạp tiền thử nghiệm");
  await expect(history.nth(1)).toContainText("+500.000");
  await userPage.context().close();
});
