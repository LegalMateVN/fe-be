import { readFileSync } from "node:fs";

import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

import { makePayoutBatch, removePayoutBatch } from "./db";
import {
  ACCOUNTANT,
  accountantSession,
  adminSession,
  API_URL,
  creditWallet,
  userSession,
  useSession,
  withdrawalCode,
  type Session,
} from "./helpers";

// Paying several withdrawals at once (accountant-voucher.md § A4): the
// accountant ticks waiting requests and sends them all to PayOS, the admin
// only follows, and both print the statement the admin signs.
//
// The local stack runs with PayOS payouts off — nothing here may ever send
// real money — so the spec checks what happens without them (the backend
// refuses, the queue is untouched) and plays PayOS's answer back to the
// page to check how a sent batch is shown. Sending itself, with every
// PayOS answer, is covered against the database by
// backend/test/withdrawal-batch-payout.e2e-spec.ts.
const vnd = (amount: number) => new Intl.NumberFormat("vi-VN").format(amount);
const AMOUNT = 100_000;

test.describe("payout batches", () => {
  test.describe.configure({ mode: "serial" });
  let ids: number[] = [];
  // The bank account this spec had to add, if the shared user had none.
  let addedAccountId: number | null = null;

  test.beforeAll(async ({ request }) => {
    const user = userSession();
    await creditWallet(request, user.user.id, AMOUNT * 2);
    addedAccountId = await ensureBankAccount(request, user);
    ids = [
      await askToWithdraw(request, user),
      await askToWithdraw(request, user),
    ];
  });

  // The shared user is left as found: what a test left waiting goes back
  // to the wallet, and an account this spec added is removed (other specs
  // add their own and expect the list empty).
  test.afterAll(async ({ request }) => {
    for (const id of ids) {
      await request.post(`${API_URL}/admin/withdrawals/${id}/reject`, {
        headers: { Authorization: `Bearer ${accountantSession().token}` },
        data: { adminNote: "Dọn dữ liệu sau khi chạy test" },
      });
    }
    if (addedAccountId !== null) {
      await request.delete(`${API_URL}/bank-accounts/${addedAccountId}`, {
        headers: { Authorization: `Bearer ${userSession().token}` },
      });
    }
  });

  test("the accountant ticks requests and pays them all through PayOS", async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const page = await (await browser.newContext()).newPage();
    await useSession(page, accountantSession());
    // As if this deployment had PayOS payout keys, so the button is live;
    // the backend itself still has them off and must refuse.
    await page.route("**/admin/withdrawals/payout-status", (route) =>
      route.fulfill({
        json: { data: { available: true }, statusCode: 200, message: "OK" },
      }),
    );
    await page.goto("/admin/withdrawals");

    const queue = page.getByTestId("withdrawal-queue");
    for (const id of ids) {
      await expect(queue).toContainText(`LMW${id}`);
      await page.getByTestId(`select-${id}`).check();
    }
    const bar = page.getByTestId("selection-bar");
    await expect(bar).toContainText(`Đã chọn 2 lệnh · ${vnd(AMOUNT * 2)}`);
    await shoot(page, "payout-batch-selected");

    await bar.getByRole("button", { name: "Chi tất cả qua PayOS" }).click();
    const dialog = page.getByTestId("bulk-payout-dialog");
    // The backend's own check of what would go, not the page's.
    await expect(dialog).toContainText(
      `Gửi 2 lệnh sang PayOS, tổng ${vnd(AMOUNT * 2)}`,
    );
    for (const id of ids) {
      await expect(dialog.getByTestId("bulk-payout-eligible")).toContainText(
        `LMW${id}`,
      );
    }
    await shoot(page, "payout-batch-confirm");

    // PayOS payouts are off on this stack: the backend refuses, nothing moves.
    await dialog.getByTestId("bulk-payout-confirm").click();
    await expect(dialog.getByRole("alert")).toContainText(
      "Chưa bật chi hộ qua PayOS",
    );
    await dialog.getByRole("button", { name: "Hủy" }).click();
    for (const id of ids) {
      await expect(
        queue.getByRole("row").filter({ hasText: `LMW${id}` }),
      ).toContainText("Chờ duyệt");
    }

    // How a sent batch comes back: one paid, one refused by PayOS.
    await page.route("**/admin/withdrawals/payouts", (route) =>
      route.fulfill({
        json: {
          data: {
            batch: {
              id: 999_999,
              code: "LMB261210-99",
              method: "payos",
              status: "confirmed",
              itemCount: 2,
              totalAmount: AMOUNT * 2,
              bankReference: null,
              createdById: 1,
              createdByName: "Kế toán",
              confirmedById: 1,
              confirmedAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            },
            results: [
              { id: ids[0], code: `LMW${ids[0]}`, outcome: "paid", reason: null, request: null },
              {
                id: ids[1],
                code: `LMW${ids[1]}`,
                outcome: "refused",
                reason: "Số tài khoản không hợp lệ",
                request: null,
              },
            ],
          },
          statusCode: 200,
          message: "OK",
        },
      }),
    );
    for (const id of ids) await page.getByTestId(`select-${id}`).check();
    await bar.getByRole("button", { name: "Chi tất cả qua PayOS" }).click();
    await dialog.getByTestId("bulk-payout-confirm").click();
    await expect(dialog).toContainText("Kết quả lô LMB261210-99");
    await expect(dialog.getByTestId("bulk-payout-result-summary")).toHaveText(
      "1 đã chi · 0 đang chờ PayOS · 1 bị từ chối · 0 bỏ qua",
    );
    await expect(dialog.getByTestId("bulk-payout-results")).toContainText(
      "Số tài khoản không hợp lệ",
    );
    await shoot(page, "payout-batch-result");
    await dialog.getByRole("button", { name: "Đóng" }).click();
    // Sent: the ticks are gone.
    await expect(bar).toBeHidden();

    await page.context().close();
  });

  test("the admin follows the queue but cannot pay from it", async ({
    browser,
    request,
  }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, adminSession());
    await page.goto("/admin/withdrawals");
    const queue = page.getByTestId("withdrawal-queue");
    await expect(queue).toContainText(`LMW${ids[0]}`);
    await expect(page.getByTestId(`select-${ids[0]}`)).toHaveCount(0);
    await expect(page.getByTestId("select-all-pending")).toHaveCount(0);
    // Printing moves no money, so the admin has it too.
    await expect(
      queue
        .getByRole("row")
        .filter({ hasText: `LMW${ids[0]}` })
        .getByTestId("statement-button"),
    ).toBeVisible();

    // The backend refuses the admin, whatever the page shows.
    const refused = await request.post(`${API_URL}/admin/withdrawals/payouts`, {
      headers: { Authorization: `Bearer ${adminSession().token}` },
      data: { ids },
    });
    expect(refused.status()).toBe(403);
    await page.context().close();
  });

  test("a batch lists its requests and prints the statement to sign", async ({
    browser,
  }) => {
    const code = `LMB991231-${String(Date.now()).slice(-4)}`;
    const batchId = await makePayoutBatch(code, ACCOUNTANT.email, ids);
    try {
      const page = await (await browser.newContext()).newPage();
      await useSession(page, accountantSession());
      await page.goto("/admin/withdrawals");
      // The queue points at the batch each request was last sent in.
      await page
        .getByTestId("withdrawal-queue")
        .getByRole("row")
        .filter({ hasText: `LMW${ids[0]}` })
        .getByRole("link", { name: `Lô ${code}` })
        .click();
      await page.waitForURL(`**/admin/withdrawals/batches/${batchId}`);

      await expect(page.getByRole("heading", { name: code })).toBeVisible();
      const items = page.getByTestId("payout-batch-items");
      for (const id of ids) await expect(items).toContainText(`LMW${id}`);
      await expect(page.getByText(vnd(AMOUNT * 2)).first()).toBeVisible();
      await shoot(page, "payout-batch-detail");

      const download = page.waitForEvent("download");
      await page.getByRole("button", { name: "In bảng kê chi" }).click();
      const pdf = await download;
      expect(pdf.suggestedFilename()).toBe(`bang-ke-chi-${code}.pdf`);
      const bytes = readFileSync(await pdf.path());
      expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");

      await page.goto("/admin/withdrawals/batches");
      await expect(page.getByTestId("payout-batches")).toContainText(code);
      await shoot(page, "payout-batch-list");
      await page.context().close();
    } finally {
      await removePayoutBatch(batchId);
    }
  });
});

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

// A waiting withdrawal of AMOUNT by the shared user, the way the form makes
// one: a code mailed for this account and amount, then the request.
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
  // The newest mail, once it is not the code of the previous request.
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

// Desktop and phone width, for looking at the layout by eye.
async function shoot(page: Page, name: string): Promise<void> {
  const dir = process.env.E2E_SCREENSHOT_DIR;
  if (!dir) return;
  await page.screenshot({ path: `${dir}/${name}-desktop.png`, fullPage: true });
  const size = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${dir}/${name}-mobile.png`, fullPage: true });
  if (size) await page.setViewportSize(size);
}
