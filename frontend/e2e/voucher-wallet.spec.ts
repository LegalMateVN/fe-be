import { expect, test, type Page } from "@playwright/test";

import {
  makeRunningVoucherCampaign,
  removeVoucherCampaigns,
  removeVoucherHandouts,
} from "./db";
import { accountantSession, adminSession, useSession, userSession } from "./helpers";

// Vouchers in clients' hands (accountant-voucher.md § B4 step 3, B7, V2):
// the client saves a running campaign's code in "Ví voucher"; the admin
// hands another campaign's voucher out by e-mail, the client finds it there
// and in the bell, and the admin and the accountant see who holds it.
//
// The campaigns are made running straight in the database (approving one
// needs money in the promotion fund, which promotion.spec.ts covers).
const CODE_PREFIX = "E2EW";

test.describe("voucher wallet", () => {
  test.describe.configure({ mode: "serial" });
  const stamp = Date.now().toString(36).toUpperCase();
  const typedCode = `${CODE_PREFIX}T${stamp}`.slice(0, 20);
  const handoutCode = `${CODE_PREFIX}H${stamp}`.slice(0, 20);
  const typedName = `Giảm 50.000đ nhập mã (e2e ${stamp})`;
  const handoutName = `Quà tặng khách thân thiết (e2e ${stamp})`;
  let handoutId: number;

  test.beforeAll(async () => {
    await makeRunningVoucherCampaign(typedCode, typedName);
    handoutId = await makeRunningVoucherCampaign(handoutCode, handoutName);
  });

  test.afterAll(async () => {
    await removeVoucherHandouts(CODE_PREFIX);
    await removeVoucherCampaigns(CODE_PREFIX);
  });

  test("the client saves a code in the voucher wallet", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, userSession());
    await page.goto("/vouchers");
    await expect(page.getByRole("heading", { name: "Ví voucher" })).toBeVisible();

    const form = page.getByTestId("voucher-add");
    await form.getByLabel("Có mã voucher?").fill("SAIMA1234");
    await form.getByRole("button", { name: "Lưu mã" }).click();
    await expect(form.getByRole("alert")).toHaveText("Mã voucher không đúng");

    await form.getByLabel("Có mã voucher?").fill(typedCode.toLowerCase());
    await form.getByRole("button", { name: "Lưu mã" }).click();
    await expect(form.getByRole("status")).toContainText(typedName);
    const card = page.getByTestId("voucher-card").filter({ hasText: typedName });
    await expect(card).toContainText("50.000");
    await expect(card).toContainText(`Đã lưu bằng mã ${typedCode}`);
    await shoot(page, "voucher-wallet");

    // The same code again: one voucher per campaign.
    await form.getByLabel("Có mã voucher?").fill(typedCode);
    await form.getByRole("button", { name: "Lưu mã" }).click();
    await expect(form.getByRole("alert")).toHaveText(
      "Bạn đã có voucher này trong Ví voucher",
    );
    await page.context().close();
  });

  test("the admin hands a voucher out by e-mail", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, adminSession());
    await page.goto("/admin/vouchers");

    await page.getByTestId(`campaign-grant-${handoutId}`).click();
    const dialog = page.getByTestId("grant-dialog");
    await dialog
      .getByLabel("Email khách hàng")
      .fill(`${userSession().user.email}\nkhong-co-ai@example.com`);
    await expect(dialog).toContainText("Đã nhập 2/500");
    await shoot(page, "voucher-grant-dialog");
    await dialog.getByTestId("grant-confirm").click();

    const result = dialog.getByTestId("grant-result");
    await expect(result).toContainText("Đã phát 1 voucher.");
    await expect(result).toContainText("khong-co-ai@example.com");
    await dialog.getByRole("button", { name: "Đóng" }).click();
    await expect(dialog).toBeHidden();
    await page.context().close();
  });

  test("the client finds the handed-out voucher and its bell", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, userSession());
    await page.goto("/vouchers");

    const card = page.getByTestId("voucher-card").filter({ hasText: handoutName });
    await expect(card).toContainText("Quà tặng từ LegalMateVN");

    await page.getByRole("button", { name: /thông báo/i }).first().click();
    await expect(
      page.getByText(`Bạn nhận được voucher “${handoutName}”`),
    ).toBeVisible();
    await page.context().close();
  });

  test("the accountant sees who holds it", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await useSession(page, accountantSession());
    await page.goto("/admin/vouchers");

    // Handing out is the admin's: the accountant only looks.
    await expect(page.getByTestId(`campaign-grant-${handoutId}`)).toHaveCount(0);
    await page.getByTestId(`campaign-holders-${handoutId}`).click();
    const holders = page.getByTestId("holders-dialog");
    await expect(holders).toContainText(userSession().user.email);
    await expect(holders).toContainText("Được phát");
    await expect(holders).toContainText("Chưa dùng");
    await shoot(page, "voucher-holders");
    await page.context().close();
  });
});

async function shoot(page: Page, name: string): Promise<void> {
  const dir = process.env.E2E_SCREENSHOT_DIR;
  if (!dir) return;
  await page.screenshot({ path: `${dir}/${name}-desktop.png`, fullPage: true });
  const size = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${dir}/${name}-mobile.png`, fullPage: true });
  if (size) await page.setViewportSize(size);
}
