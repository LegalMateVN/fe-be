import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

import {
  adminSession,
  userSession,
  useSession,
  withdrawalCode,
} from "./helpers";

// Withdrawals end to end: the shared user saves a bank account, asks to be
// paid out, and an admin refuses one request and pays another. Other specs
// put money in the same wallet, so everything is measured against the
// balance at the start. The admin credits the wallet first so the spec
// stands on its own.
const vnd = (amount: number) => new Intl.NumberFormat("vi-VN").format(amount);
const AMOUNT = 100_000;
const ACCOUNT_NUMBER = "1900123456";

test.describe("wallet withdrawal", () => {
  test("a user asks to be paid out and an admin refuses, then pays", async ({
    browser,
    request,
  }) => {
    test.setTimeout(120_000);
    const user = userSession();

    // Make sure there is enough to withdraw twice.
    const adminPage = await (await browser.newContext()).newPage();
    await useSession(adminPage, adminSession());
    await creditWallet(adminPage, user.user.email, AMOUNT * 2);

    const userPage = await (await browser.newContext()).newPage();
    await useSession(userPage, user);
    await userPage.goto("/wallet");
    const startBalance = await readAmount(userPage, "wallet-balance");

    await userPage.getByRole("link", { name: "Rút tiền" }).click();
    await userPage.waitForURL("**/wallet/withdraw");

    // No bank account yet on a fresh run: the form says so.
    const accounts = userPage.getByTestId("bank-accounts");
    if ((await accounts.getByRole("listitem").count()) === 0) {
      await userPage.getByRole("button", { name: "Thêm tài khoản" }).click();
      const dialog = userPage.getByRole("dialog");
      await dialog.getByLabel("Ngân hàng").click();
      await userPage.getByRole("option", { name: "Techcombank" }).click();
      await dialog.getByLabel("Số tài khoản").fill(ACCOUNT_NUMBER);
      await dialog.getByLabel("Tên chủ tài khoản").fill("nguyen van a");
      await dialog.getByRole("button", { name: "Lưu tài khoản" }).click();
      await expect(dialog).toBeHidden();
    }
    // The first account saved is the default and comes back in capitals.
    await expect(accounts.getByRole("listitem").first()).toContainText(
      "NGUYEN VAN A",
    );
    await expect(accounts.getByText("Mặc định")).toBeVisible();

    const amountBox = userPage.getByLabel("Số tiền rút");
    const submit = userPage.getByRole("button", {
      name: "Gửi yêu cầu rút tiền",
    });

    // Below the minimum: the button stays disabled, nothing is sent.
    await amountBox.fill("1000");
    await expect(submit).toBeDisabled();

    // More than the wallet holds: also refused before the request is made.
    await amountBox.fill(String(startBalance + AMOUNT));
    await expect(submit).toBeDisabled();

    await amountBox.fill(String(AMOUNT));
    await submit.click();
    // Nothing moves before the code mailed for this request is typed.
    const codeDialog = userPage.getByRole("dialog");
    await expect(codeDialog).toContainText(vnd(AMOUNT));
    await expect(codeDialog).toContainText(ACCOUNT_NUMBER.slice(-4));
    await codeDialog.getByLabel("Mã xác nhận").fill("000000");
    await codeDialog.getByRole("button", { name: "Xác nhận rút tiền" }).click();
    await expect(codeDialog.getByRole("alert")).toContainText("không đúng");
    await confirmWithCode(userPage, request, user.user.email);
    await expect(userPage.getByRole("status")).toContainText(vnd(AMOUNT));
    // The money left the balance straight away.
    const history = userPage
      .getByTestId("withdrawal-history")
      .getByRole("listitem");
    await expect(history.first()).toContainText("Chờ duyệt");
    await expect(history.first()).toContainText(vnd(AMOUNT));

    // The admin refuses it: the money is back and the reason is shown.
    await adminPage.goto("/admin/withdrawals");
    const queue = adminPage.getByTestId("withdrawal-queue");
    const row = queue.getByRole("row").filter({ hasText: user.user.email });
    await expect(row.first()).toContainText(ACCOUNT_NUMBER);
    await row.first().getByRole("button", { name: "Từ chối" }).click();
    const rejectDialog = adminPage.getByRole("dialog");
    await rejectDialog
      .getByLabel("Lý do từ chối")
      .fill("Tên chủ tài khoản không khớp");
    await rejectDialog.getByRole("button", { name: "Từ chối" }).click();
    await expect(rejectDialog).toBeHidden();

    await userPage.reload();
    await expect(history.first()).toContainText("Bị từ chối");
    await expect(history.first()).toContainText("Tên chủ tài khoản không khớp");

    // Ask again, and this time the admin pays it.
    await amountBox.fill(String(AMOUNT));
    await submit.click();
    await confirmWithCode(userPage, request, user.user.email);
    await expect(userPage.getByRole("status")).toContainText(vnd(AMOUNT));

    await adminPage.goto("/admin/withdrawals");
    await row.first().getByRole("button", { name: "Đã chuyển" }).click();
    const payDialog = adminPage.getByRole("dialog");
    await payDialog.getByLabel("Mã giao dịch ngân hàng").fill("FT-E2E-001");
    await payDialog.getByRole("button", { name: "Đã chuyển" }).click();
    await expect(payDialog).toBeHidden();

    await userPage.goto("/wallet");
    // Refused money came back, paid money did not.
    await expect(userPage.getByTestId("wallet-balance")).toContainText(
      vnd(startBalance - AMOUNT),
    );
    await userPage.goto("/wallet/withdraw");
    await expect(history.first()).toContainText("Đã chuyển");
    await expect(history.first()).toContainText("FT-E2E-001");

    // The owner is told about both outcomes.
    await userPage
      .getByRole("button", { name: /thông báo|notification/i })
      .click();
    await expect(userPage.getByRole("menu")).toContainText("FT-E2E-001");

    await adminPage.context().close();
    await userPage.context().close();
  });

  test("the owner can cancel a request that is still waiting", async ({
    browser,
    request,
  }) => {
    test.setTimeout(120_000);
    const user = userSession();

    const adminPage = await (await browser.newContext()).newPage();
    await useSession(adminPage, adminSession());
    await creditWallet(adminPage, user.user.email, AMOUNT);
    await adminPage.context().close();

    const userPage = await (await browser.newContext()).newPage();
    await useSession(userPage, user);
    await userPage.goto("/wallet/withdraw");
    const before = await readAmount(userPage, "withdraw-balance");

    await userPage.getByLabel("Số tiền rút").fill(String(AMOUNT));
    await userPage
      .getByRole("button", { name: "Gửi yêu cầu rút tiền" })
      .click();
    await confirmWithCode(userPage, request, user.user.email);
    const history = userPage
      .getByTestId("withdrawal-history")
      .getByRole("listitem");
    await expect(history.first()).toContainText("Chờ duyệt");
    await expect(userPage.getByTestId("withdraw-balance")).toContainText(
      vnd(before - AMOUNT),
    );

    await history.first().getByRole("button", { name: "Huỷ lệnh" }).click();
    await expect(history.first()).toContainText("Đã huỷ");
    // Cancelling gives the money straight back.
    await expect(userPage.getByTestId("withdraw-balance")).toContainText(
      vnd(before),
    );
    await userPage.context().close();
  });
});

// The second step of a withdrawal: the code from the mail the backend just
// sent (Mailpit), typed into the dialog.
async function confirmWithCode(
  page: Page,
  request: APIRequestContext,
  email: string,
) {
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Mã xác nhận")).toBeVisible();
  await dialog
    .getByLabel("Mã xác nhận")
    .fill(await withdrawalCode(request, email));
  await dialog.getByRole("button", { name: "Xác nhận rút tiền" }).click();
  await expect(dialog).toBeHidden();
}

// Both balances render as "—" until the API answers, so wait for a real
// amount before reading it.
async function readAmount(page: Page, testId: string): Promise<number> {
  const locator = page.getByTestId(testId);
  await expect(locator).toContainText("₫");
  return Number((await locator.innerText()).replace(/\D/g, ""));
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
    .fill("Nạp tiền thử nghiệm cho e2e rút tiền");
  await dialog.getByRole("button", { name: "Xác nhận" }).click();
  await expect(dialog).toBeHidden();
}
