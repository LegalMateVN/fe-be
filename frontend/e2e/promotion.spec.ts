import { expect, test, type Page } from "@playwright/test";

import { removeVoucherCampaigns } from "./db";
import {
  accountantSession,
  adminSession,
  API_URL,
  useSession,
} from "./helpers";

// The promotion fund and voucher campaigns (accountant-voucher.md § B2–B4,
// V1): the accountant puts money into the fund, the admin drafts and
// submits a campaign, the accountant approves its budget against the free
// part of the fund. Each role only sees its own buttons, and the backend
// refuses the other role anyway.
//
// Paying into the fund through PayOS is covered against the database by
// backend/test/promotion.e2e-spec.ts (PayOS scripted); here only the page
// that comes back from PayOS is checked, with PayOS's answer played back.
const vnd = (amount: number) => new Intl.NumberFormat("vi-VN").format(amount);
const FUNDING = 3_000_000;
const BUDGET = 500_000;
const CODE_PREFIX = "E2EV";

test.describe("promotion fund and voucher campaigns", () => {
  test.describe.configure({ mode: "serial" });
  const code = `${CODE_PREFIX}${Date.now().toString(36).toUpperCase()}`.slice(
    0,
    20,
  );

  test.afterAll(async ({ request }) => {
    await removeVoucherCampaigns(CODE_PREFIX);
    // Leave the fund as found: what this spec put in goes back to revenue.
    await request.post(`${API_URL}/admin/promotion-fund/return-to-revenue`, {
      headers: { Authorization: `Bearer ${accountantSession().token}` },
      data: { amount: FUNDING, note: "Dọn dữ liệu sau khi chạy test" },
    });
  });

  test("the accountant records money put into the fund", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, accountantSession());
    await page.goto("/admin/finance/promotion");
    const free = await readAmount(page, "fund-free");

    await page.getByRole("button", { name: "Ghi chuyển khoản" }).click();
    const dialog = page.getByTestId("fund-dialog");
    await dialog.getByLabel("Số tiền").fill(String(FUNDING));
    await dialog.getByLabel("Mã giao dịch ngân hàng").fill("FT-E2E-QUY-001");
    await shoot(page, "promotion-fund-dialog");
    await dialog.getByTestId("fund-dialog-submit").click();
    await expect(dialog).toBeHidden();

    await expect(page.getByRole("status")).toContainText(
      "Đã cập nhật quỹ khuyến mãi",
    );
    await expect(page.getByTestId("fund-free")).toContainText(
      vnd(free + FUNDING),
    );
    await expect(page.getByTestId("fund-ledger")).toContainText(
      "FT-E2E-QUY-001",
    );
    await shoot(page, "promotion-fund");
    await page.context().close();
  });

  test("the admin drafts a campaign and submits it", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, adminSession());
    await page.goto("/admin/vouchers");

    await page.getByTestId("campaign-new").click();
    const form = page.getByTestId("campaign-form");
    await form.getByLabel("Tên chiến dịch").fill("Giảm 50.000đ lần đầu (e2e)");
    await form.getByLabel("Mã khách nhập (không bắt buộc)").fill(code.toLowerCase());
    await form.getByLabel("Giảm (đồng)").fill("50000");
    await form.getByLabel("Số lượt").fill("10");
    await form.getByLabel("Ngân sách (đồng)").fill(String(BUDGET));
    await shoot(page, "voucher-form");
    await form.getByTestId("campaign-save").click();
    await expect(form).toBeHidden();

    const row = page.getByTestId("campaigns").getByRole("row").filter({
      hasText: code,
    });
    await expect(row).toContainText("Nháp");
    await row.getByRole("button", { name: "Gửi duyệt" }).click();
    await expect(row).toContainText("Chờ duyệt");
    // Approving is the accountant's: the admin has no such button.
    await expect(row.getByRole("button", { name: "Duyệt" })).toHaveCount(0);
    await shoot(page, "vouchers-admin");
    await page.context().close();
  });

  test("the accountant approves the budget against the free fund, then ends it", async ({
    browser,
  }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, accountantSession());
    await page.goto("/admin/vouchers");
    const row = page.getByTestId("campaigns").getByRole("row").filter({
      hasText: code,
    });
    await expect(row.getByRole("button", { name: "Sửa" })).toHaveCount(0);

    await row.getByRole("button", { name: "Duyệt" }).click();
    const dialog = page.getByTestId("campaign-decision");
    await expect(dialog).toContainText(`Ngân sách ${vnd(BUDGET)}`);
    await shoot(page, "voucher-approve");
    await dialog.getByTestId("campaign-decision-confirm").click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText("Đang chạy");

    // Its budget is promised now.
    await page.goto("/admin/finance/promotion");
    expect(await readAmount(page, "fund-committed")).toBeGreaterThanOrEqual(
      BUDGET,
    );

    await page.goto("/admin/vouchers");
    await row.getByRole("button", { name: "Kết thúc" }).click();
    await page.getByTestId("campaign-decision-confirm").click();
    await expect(row).toContainText("Đã kết thúc");
    await page.context().close();
  });

  test("each role is refused the other's money actions", async ({ request }) => {
    const asAdmin = { Authorization: `Bearer ${adminSession().token}` };
    const asAccountant = {
      Authorization: `Bearer ${accountantSession().token}`,
    };
    const funding = await request.post(
      `${API_URL}/admin/promotion-fund/fundings/manual`,
      {
        headers: asAdmin,
        data: { amount: 1_000_000, bankReference: "FT-NOPE" },
      },
    );
    expect(funding.status()).toBe(403);
    const drafted = await request.post(`${API_URL}/admin/voucher-campaigns`, {
      headers: asAccountant,
      data: {
        name: "Không được",
        discountType: "fixed",
        discountValue: 50_000,
        quota: 1,
        budget: 50_000,
        startsAt: new Date().toISOString(),
        endsAt: new Date(Date.now() + 86_400_000).toISOString(),
      },
    });
    expect(drafted.status()).toBe(403);
  });

  test("the admin follows the fund without moving money", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, adminSession());
    await page.goto("/admin/finance/promotion");
    await expect(page.getByTestId("fund-summary")).toBeVisible();
    await expect(page.getByTestId("fund-actions")).toHaveCount(0);
    await page.context().close();
  });

  test("coming back from PayOS shows the money arriving", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, accountantSession());
    // PayOS's answer, played back: first still waiting, then paid.
    let asked = 0;
    await page.route("**/admin/promotion-fund/fundings/payos/424242", (route) =>
      route.fulfill({
        json: {
          statusCode: 200,
          message: "OK",
          data: {
            id: 1,
            source: "payos",
            amount: 2_000_000,
            status: ++asked < 2 ? "pending" : "paid",
            orderCode: 424242,
            checkoutUrl: null,
            expiresAt: null,
            bankReference: null,
            note: null,
            createdById: 1,
            createdByName: "Kế toán",
            paidAt: null,
            createdAt: new Date().toISOString(),
          },
        },
      }),
    );
    await page.goto("/admin/finance/promotion?funding=424242");
    const result = page.getByTestId("payos-result");
    await expect(result).toContainText("Đang chờ PayOS xác nhận");
    await expect(result).toContainText(`Quỹ đã nhận ${vnd(2_000_000)}`, {
      timeout: 10_000,
    });
    await page.context().close();
  });
});

// Amounts render as "—" until the API answers.
async function readAmount(page: Page, testId: string): Promise<number> {
  const locator = page.getByTestId(testId);
  await expect(locator).toContainText("₫");
  return Number((await locator.innerText()).replace(/\D/g, ""));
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
