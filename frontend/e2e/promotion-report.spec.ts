import { readFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

import {
  accountantSession,
  adminSession,
  API_URL,
  userSession,
  useSession,
} from "./helpers";

// The promotion report (accountant-voucher.md V4): voucher costs, pairs
// using vouchers often and fees waived, for both staff roles, with an
// Excel file. The figures themselves are checked against the database by
// backend/test/promotion-report.e2e-spec.ts; here, that the page shows
// them for the dates picked and exports them.
test.describe("promotion report", () => {
  test("the accountant reads it from the menu and exports it", async ({
    browser,
  }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, accountantSession());
    await page.goto("/admin/finance");
    await page.getByRole("link", { name: "Báo cáo khuyến mãi" }).click();
    await page.waitForURL("**/admin/finance/voucher-report");

    await expect(
      page.getByRole("heading", { name: "Báo cáo khuyến mãi" }),
    ).toBeVisible();
    const report = page.getByTestId("promotion-report");
    await expect(report).toBeVisible();
    for (const heading of [
      "Chi phí voucher theo tháng",
      "Chi phí voucher theo chiến dịch",
      "Cặp khách – luật sư dùng voucher nhiều",
      "Phí đã miễn giảm theo tháng",
      "Phí đã miễn giảm theo chương trình",
    ]) {
      await expect(report.getByRole("heading", { name: heading })).toBeVisible();
    }
    await expect(page.getByTestId("figure-voucher-cost")).toContainText("đ");
    await shoot(page, "promotion-report");

    // A day with nothing in it: every table says so.
    await page.locator("#report-from").fill("2020-01-01");
    await page.locator("#report-to").fill("2020-01-01");
    await expect(page.getByTestId("figure-voucher-cost")).toContainText("0");
    await expect(report.getByText("Không có cặp nào trong khoảng này.")).toBeVisible();

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /Xuất Excel/ }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^bao-cao-khuyen-mai_.*\.xlsx$/);
    expect(readFileSync(await file.path()).subarray(0, 2).toString()).toBe(
      "PK",
    );
    await page.context().close();
  });

  test("the admin reads it too; a client cannot", async ({
    browser,
    request,
  }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, adminSession());
    await page.goto("/admin/finance/voucher-report");
    await expect(page.getByTestId("promotion-report")).toBeVisible();
    await page.context().close();

    const now = new Date();
    const refused = await request.get(`${API_URL}/admin/promotion-reports`, {
      headers: { Authorization: `Bearer ${userSession().token}` },
      params: {
        from: new Date(now.getTime() - 86_400_000).toISOString(),
        to: now.toISOString(),
      },
    });
    expect(refused.status()).toBe(403);
  });
});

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
