import { readFileSync } from "node:fs";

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
  userSession,
  useSession,
  withdrawalCode,
  type Session,
} from "./helpers";

// Paying withdrawals by hand as one batch (accountant-voucher.md § A4.2):
// the accountant ticks waiting requests, makes a batch, transfers at the
// bank from the Excel file or each line's VietQR code, then settles each
// line (transferred / failed) until the batch closes itself; or cancels
// it while nothing is settled. The admin only follows. Nothing here goes
// through PayOS; the money moves are covered against the database by
// backend/test/withdrawal-manual-batch.e2e-spec.ts.
const vnd = (amount: number) => new Intl.NumberFormat("vi-VN").format(amount);
const AMOUNT = 100_000;

test.describe("manual payout batches", () => {
  test.describe.configure({ mode: "serial" });
  const ids: number[] = [];
  let addedAccountId: number | null = null;

  test.beforeAll(async ({ request }) => {
    const user = userSession();
    await creditWallet(request, user.user.id, AMOUNT * 4);
    addedAccountId = await ensureBankAccount(request, user);
    for (let i = 0; i < 3; i++) ids.push(await askToWithdraw(request, user));
  });

  // What a test left waiting goes back to the wallet; paid ones stay paid
  // (the credit above covered them).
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

  test("the accountant makes a batch, transfers and settles it line by line", async ({
    browser,
    request,
  }) => {
    test.setTimeout(120_000);
    const page = await (await browser.newContext()).newPage();
    await useSession(page, accountantSession());
    await page.goto("/admin/withdrawals");

    for (const id of ids) await page.getByTestId(`select-${id}`).check();
    const bar = page.getByTestId("selection-bar");
    await expect(bar).toContainText(`Đã chọn 3 lệnh · ${vnd(AMOUNT * 3)}`);
    await bar.getByTestId("pay-manual-batch").click();
    const dialog = page.getByTestId("manual-batch-dialog");
    await expect(dialog).toContainText(`3 lệnh · ${vnd(AMOUNT * 3)}`);
    await shoot(page, "manual-batch-confirm");
    await dialog.getByTestId("manual-batch-create").click();
    await page.waitForURL(/\/admin\/withdrawals\/batches\/\d+$/);

    const panel = page.getByTestId("manual-batch-panel");
    await expect(panel).toContainText("Còn 3 dòng chờ xác nhận");
    // The shared user's bank has a BIN: one VietQR code per line.
    await expect(panel.getByTestId("manual-batch-qr")).toHaveCount(3);
    for (const id of ids) {
      await expect(panel).toContainText(`LMW${id} LEGALMATEVN`);
    }
    await shoot(page, "manual-batch-open");

    const download = page.waitForEvent("download");
    await panel.getByTestId("manual-batch-excel").click();
    const xlsx = await download;
    expect(xlsx.suggestedFilename()).toMatch(/^chuyen-khoan-LMB\d{6}-\d+\.xlsx$/);
    expect(readFileSync(await xlsx.path()).subarray(0, 2).toString()).toBe(
      "PK",
    );

    // Held: the owner can no longer cancel a request in the batch.
    const cancelled = await request.post(
      `${API_URL}/wallets/me/withdrawals/${ids[0]}/cancel`,
      { headers: { Authorization: `Bearer ${userSession().token}` } },
    );
    expect(cancelled.ok()).toBe(false);

    const line = (id: number) =>
      panel.locator(`[data-testid="manual-batch-line"][data-code="LMW${id}"]`);
    const confirm = panel.getByTestId("manual-batch-confirm");

    // A transferred line needs a reference: none given, nothing to confirm.
    await line(ids[0]).getByTestId("line-mark-paid").click();
    await expect(confirm).toBeDisabled();
    await line(ids[0]).getByTestId("line-reference").fill("FT-E2E-1");
    await line(ids[1]).getByTestId("line-mark-failed").click();
    await line(ids[1]).getByTestId("line-reason").fill("Sai số tài khoản");
    await expect(confirm).toHaveText("Xác nhận 2 dòng");
    await shoot(page, "manual-batch-deciding");
    await confirm.click();
    await expect(panel.getByRole("status")).toContainText(
      "Đã xác nhận 2 dòng.",
    );
    await expect(panel).toContainText("Còn 1 dòng chờ xác nhận");
    // The failed line drops out of what the batch pays out.
    await expect(page.getByText(vnd(AMOUNT * 2)).first()).toBeVisible();
    await expect(page.getByTestId("payout-batch-created-with")).toContainText(
      `Lúc lập lô: 3 lệnh · ${vnd(AMOUNT * 3)}`,
    );
    // Its owner is told, with the reason.
    const bells = (
      await (
        await request.get(`${API_URL}/notifications`, {
          headers: { Authorization: `Bearer ${userSession().token}` },
        })
      ).json()
    ).data as { type: string; data: { reason?: string } }[];
    expect(
      bells.some(
        (bell) =>
          bell.type === "withdrawal_transfer_failed" &&
          bell.data.reason === "Sai số tài khoản",
      ),
    ).toBe(true);

    // The last one with the batch's common reference closes the batch.
    await page.locator("#common-reference").fill("FT-E2E-LO");
    await line(ids[2]).getByTestId("line-mark-paid").click();
    await confirm.click();
    await expect(page.getByTestId("manual-batch-panel")).toHaveCount(0);
    await expect(page.getByText("Đã chốt")).toBeVisible();
    await expect(page.getByText("FT-E2E-LO").first()).toBeVisible();
    await shoot(page, "manual-batch-closed");

    const items = page.getByTestId("payout-batch-items");
    await expect(
      items.getByRole("row").filter({ hasText: `LMW${ids[0]}` }),
    ).toContainText("FT-E2E-1");
    await expect(
      items.getByRole("row").filter({ hasText: `LMW${ids[1]}` }),
    ).toContainText("Sai số tài khoản");

    // The failed one is back in the queue, with its reason.
    await page.goto("/admin/withdrawals");
    await expect(
      page
        .getByTestId("withdrawal-queue")
        .getByRole("row")
        .filter({ hasText: `LMW${ids[1]}` }),
    ).toContainText("Chờ duyệt");
    await page.context().close();
  });

  test("a batch nothing was transferred in can be cancelled", async ({
    browser,
    request,
  }) => {
    const id = await askToWithdraw(request, userSession());
    ids.push(id);
    const made = await request.post(`${API_URL}/admin/payout-batches/manual`, {
      headers: { Authorization: `Bearer ${accountantSession().token}` },
      data: { ids: [id] },
    });
    expect(made.ok(), await made.text()).toBe(true);
    const batch = (await made.json()).data.batch as { id: number; code: string };

    const page = await (await browser.newContext()).newPage();
    await useSession(page, accountantSession());
    await page.goto(`/admin/withdrawals/batches/${batch.id}`);
    await page.getByTestId("manual-batch-cancel").click();
    await expect(page.getByRole("dialog")).toContainText(
      `Huỷ lô ${batch.code}?`,
    );
    await page.getByTestId("manual-batch-cancel-confirm").click();
    await expect(page.getByText("Đã huỷ")).toBeVisible();
    await expect(page.getByTestId("manual-batch-panel")).toHaveCount(0);

    await page.goto("/admin/withdrawals");
    await expect(
      page
        .getByTestId("withdrawal-queue")
        .getByRole("row")
        .filter({ hasText: `LMW${id}` }),
    ).toContainText("Chờ duyệt");
    await page.context().close();
  });

  test("the admin follows an open batch but cannot settle it", async ({
    browser,
    request,
  }) => {
    const id = await askToWithdraw(request, userSession());
    ids.push(id);
    const asAdmin = await request.post(
      `${API_URL}/admin/payout-batches/manual`,
      {
        headers: { Authorization: `Bearer ${adminSession().token}` },
        data: { ids: [id] },
      },
    );
    expect(asAdmin.status()).toBe(403);

    const made = await request.post(`${API_URL}/admin/payout-batches/manual`, {
      headers: { Authorization: `Bearer ${accountantSession().token}` },
      data: { ids: [id] },
    });
    const batch = (await made.json()).data.batch as { id: number; code: string };
    try {
      const page = await (await browser.newContext()).newPage();
      await useSession(page, adminSession());
      await page.goto(`/admin/withdrawals/batches/${batch.id}`);
      await expect(page.getByRole("heading", { name: batch.code })).toBeVisible();
      await expect(page.getByTestId("payout-batch-items")).toContainText(
        `LMW${id}`,
      );
      await expect(page.getByTestId("manual-batch-panel")).toHaveCount(0);

      const confirm = await request.post(
        `${API_URL}/admin/payout-batches/${batch.id}/confirm`,
        {
          headers: { Authorization: `Bearer ${adminSession().token}` },
          data: { lines: [{ id, outcome: "paid", bankReference: "FT1" }] },
        },
      );
      expect(confirm.status()).toBe(403);
      await page.context().close();
    } finally {
      // Back to the queue, so afterAll can give the money back.
      await request.post(`${API_URL}/admin/payout-batches/${batch.id}/cancel`, {
        headers: { Authorization: `Bearer ${accountantSession().token}` },
      });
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
