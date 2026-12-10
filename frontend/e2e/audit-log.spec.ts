import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

import {
  accountantSession,
  adminSession,
  API_URL,
  creditWallet,
  uniqueSuffix,
  userSession,
  useSession,
  withdrawalCode,
  type Session,
} from "./helpers";

// The audit log (accountant-voucher.md § A3, K2): every money action by
// staff or PayOS leaves a line nobody can change. Both the accountant and
// the admin read it on /admin/audit-logs, and a withdrawal's own lines make
// up its "Lịch sử". The backend side (append-only trigger, one line per
// action, rolled back with it) is covered against the database by
// backend/test/audit-log.e2e-spec.ts.
const AMOUNT = 100_000;

test.describe("audit log", () => {
  test("the accountant's wallet adjustment shows up for both staff roles", async ({
    browser,
    request,
  }) => {
    const user = userSession();
    const note = `Bù phí chuyển khoản ${uniqueSuffix()}`;
    const credited = await creditWallet(request, user.user.id, 20_000, note);
    expect(credited.ok(), await credited.text()).toBe(true);

    // Signed in one after the other (a loop of useSession reads as a
    // React hook to eslint).
    const accountantPage = await (await browser.newContext()).newPage();
    await useSession(accountantPage, accountantSession());
    await expectAdjustmentLine(accountantPage, note, "accountant");
    const adminPage = await (await browser.newContext()).newPage();
    await useSession(adminPage, adminSession());
    await expectAdjustmentLine(adminPage, note, "admin");
  });

  test("a refused withdrawal's history reads from request to refusal", async ({
    browser,
    request,
  }) => {
    test.setTimeout(120_000);
    const user = userSession();
    await creditWallet(request, user.user.id, AMOUNT);
    const addedAccountId = await ensureBankAccount(request, user);
    const id = await askToWithdraw(request, user);
    const reason = `Sai tên chủ tài khoản ${uniqueSuffix()}`;
    try {
      const refused = await request.post(
        `${API_URL}/admin/withdrawals/${id}/reject`,
        {
          headers: { Authorization: `Bearer ${accountantSession().token}` },
          data: { adminNote: reason },
        },
      );
      expect(refused.ok(), await refused.text()).toBe(true);

      const page = await (await browser.newContext()).newPage();
      await useSession(page, adminSession());
      await page.goto("/admin/withdrawals");
      await page.getByRole("combobox").first().click();
      await page.getByRole("option", { name: "Bị từ chối" }).click();
      await page.getByTestId(`timeline-${id}`).click();

      const timeline = page.getByTestId("withdrawal-timeline");
      await expect(timeline.getByRole("listitem")).toHaveCount(2);
      await expect(timeline.getByRole("listitem").first()).toContainText(
        "Tạo lệnh rút",
      );
      const last = timeline.getByRole("listitem").last();
      await expect(last).toContainText("Từ chối lệnh rút");
      await expect(last).toContainText("Kế toán");
      await expect(last).toContainText(reason);
      await shoot(page, "withdrawal-timeline");
      await page.context().close();
    } finally {
      if (addedAccountId !== null) {
        await request.delete(`${API_URL}/bank-accounts/${addedAccountId}`, {
          headers: { Authorization: `Bearer ${user.token}` },
        });
      }
    }
  });

  test("the log can't be written to over the API", async ({ request }) => {
    for (const method of ["post", "patch", "delete"] as const) {
      const response = await request[method](`${API_URL}/admin/audit-logs`, {
        headers: { Authorization: `Bearer ${adminSession().token}` },
      });
      expect(response.status()).toBe(404);
    }
    // And clients can't read it.
    const asUser = await request.get(`${API_URL}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${userSession().token}` },
    });
    expect(asUser.status()).toBe(403);
  });
});

// Opens the log from the menu and finds the line of that adjustment.
async function expectAdjustmentLine(
  page: Page,
  note: string,
  role: string,
): Promise<void> {
  await page.goto("/admin/finance");
  await page.getByRole("link", { name: "Nhật ký thao tác" }).click();
  await page.waitForURL("**/admin/audit-logs");
  const row = page
    .getByTestId("audit-log-table")
    .getByRole("row")
    .filter({ hasText: note });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Điều chỉnh ví");
  await expect(row).toContainText("Kế toán");
  await expect(row).toContainText("20.000");
  await shoot(page, `audit-log-${role}`);
  await page.context().close();
}

// Gives the shared user a bank account to be paid to, unless it has one.
// Returns the id of the one added, or null when there already was one.
async function ensureBankAccount(
  request: APIRequestContext,
  session: Session,
): Promise<number | null> {
  const headers = { Authorization: `Bearer ${session.token}` };
  const accounts = (
    await (await request.get(`${API_URL}/bank-accounts`, { headers })).json()
  ).data as { id: number }[];
  if (accounts.length > 0) return null;
  const created = await request.post(`${API_URL}/bank-accounts`, {
    headers,
    data: {
      bankCode: "VCB",
      bankName: "Ngân hàng TMCP Ngoại thương Việt Nam",
      accountNumber: "0071000123456",
      accountHolderName: "NGUYEN VAN A",
    },
  });
  expect(created.ok(), await created.text()).toBe(true);
  return (await created.json()).data.id as number;
}

// A waiting withdrawal of AMOUNT, the way the form makes one: a code
// mailed for this account and amount, then the request.
async function askToWithdraw(
  request: APIRequestContext,
  session: Session,
): Promise<number> {
  const headers = { Authorization: `Bearer ${session.token}` };
  const accounts = (
    await (await request.get(`${API_URL}/bank-accounts`, { headers })).json()
  ).data as { id: number; isDefault: boolean }[];
  const bankAccountId = (accounts.find((a) => a.isDefault) ?? accounts[0]).id;

  const before = await withdrawalCode(request, session.user.email).catch(
    () => null,
  );
  const asked = await request.post(`${API_URL}/wallets/me/withdrawals/code`, {
    headers,
    data: { bankAccountId, amount: AMOUNT },
  });
  expect(asked.ok(), await asked.text()).toBe(true);
  let code = await withdrawalCode(request, session.user.email);
  for (let attempt = 0; code === before && attempt < 20; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    code = await withdrawalCode(request, session.user.email);
  }
  const made = await request.post(`${API_URL}/wallets/me/withdrawals`, {
    headers,
    data: { bankAccountId, amount: AMOUNT, code },
  });
  expect(made.ok(), await made.text()).toBe(true);
  return (await made.json()).data.id as number;
}

async function shoot(page: Page, name: string): Promise<void> {
  const dir = process.env.E2E_SCREENSHOT_DIR;
  if (!dir) return;
  await page.screenshot({ path: `${dir}/${name}-desktop.png`, fullPage: true });
  const size = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${dir}/${name}-mobile.png`, fullPage: true });
  if (size) await page.setViewportSize(size);
}
