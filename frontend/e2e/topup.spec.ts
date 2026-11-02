import { expect, test, type Page } from "@playwright/test";

import { userSession, useSession } from "./helpers";

// Wallet top-ups. The first test needs nothing outside the stack and works
// whichever gateways the deployment has keys for; the second pays for real
// on MoMo's sandbox (public test credentials, test ATM card), so it depends
// on MoMo's servers and is opt-in: E2E_MOMO=1 npx playwright test, with the
// sandbox keys in the backend's .env (see .env.example).
test.describe("wallet top-up", () => {
  test("the top-up form offers the configured gateways and checks the amount", async ({
    page,
  }) => {
    await useSession(page, userSession());
    await page.goto("/wallet");
    await page.getByRole("link", { name: "Nạp tiền" }).click();
    await page.waitForURL("**/wallet/topup");

    // What the page offers depends on which keys the deployment has, so
    // nothing here assumes a particular gateway is present or selected:
    // at least one must be offered, and the sandbox notice is only checked
    // when the sandbox is actually on offer.
    const gateways = page.getByRole("radio");
    await expect(gateways.first()).toBeVisible();
    const momo = page.getByRole("radio", { name: /MoMo/ });
    if ((await momo.count()) > 0 && (await momo.isEnabled())) {
      await momo.click();
      await expect(momo).toHaveAttribute("aria-checked", "true");
      await expect(page.getByText("9704 0000 0000 0018")).toBeVisible();
    }

    await page.getByLabel("Số tiền").fill("5000");
    await page.getByRole("button", { name: "Tiếp tục thanh toán" }).click();
    await expect(page.getByText("Từ 10.000").last()).toBeVisible();
    await expect(page).toHaveURL(/\/wallet\/topup$/);
  });

  test("pays 50,000 VND with MoMo's sandbox and the wallet is credited", async ({
    page,
  }) => {
    test.skip(!process.env.E2E_MOMO, "Set E2E_MOMO=1 to pay on MoMo's sandbox.");
    test.setTimeout(180_000);
    await useSession(page, userSession());
    await page.goto("/wallet");
    const before = await balance(page);

    await page.goto("/wallet/topup");
    await page.getByRole("button", { name: "50.000" }).click();
    await page.getByRole("button", { name: "Tiếp tục thanh toán" }).click();
    await page.waitForURL(/test-payment\.momo\.vn/, { timeout: 30_000 });
    await payWithTestCard(page);

    // MoMo sends the browser back to our result page, which confirms the
    // payment by asking the backend (which asks MoMo).
    await page.waitForURL(/\/wallet\/topups\/\d+/, { timeout: 90_000 });
    await expect(page.getByTestId("topup-result")).toContainText(
      "Nạp tiền thành công",
      { timeout: 60_000 },
    );

    await page.getByRole("link", { name: "Về ví của tôi" }).click();
    await expect.poll(() => balance(page)).toBe(before + 50_000);
    await expect(
      page.getByTestId("wallet-history").getByRole("listitem").first(),
    ).toContainText("Nạp tiền");
  });
});

test("leaving MoMo's page with the back button offers to resume or cancel", async ({
  page,
}) => {
  test.skip(!process.env.E2E_MOMO, "Set E2E_MOMO=1 to use MoMo's sandbox.");
  test.setTimeout(90_000);
  await useSession(page, userSession());
  await page.goto("/wallet/topup");
  await page.getByRole("button", { name: "100.000" }).click();
  await page.getByRole("button", { name: "Tiếp tục thanh toán" }).click();
  await page.waitForURL(/test-payment\.momo\.vn/, { timeout: 30_000 });

  await page.goBack();
  await page.waitForURL("**/wallet/topup");
  const banner = page.getByTestId("topup-pending-banner");
  await expect(banner).toContainText("100.000");
  await expect(banner.getByRole("link", { name: "Mở lại trang thanh toán" })).toHaveAttribute(
    "href",
    /test-payment\.momo\.vn/,
  );

  await banner.getByRole("button", { name: "Huỷ lệnh nạp" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Huỷ lệnh nạp" })
    .click();
  await expect(banner).toBeHidden();
  await expect(page.getByTestId("topup-recent").getByRole("listitem").first()).toContainText(
    "Đã huỷ",
  );
});

async function balance(page: Page): Promise<number> {
  const text = await page.getByTestId("wallet-balance").innerText();
  return Number(text.replace(/\D/g, ""));
}

// MoMo's sandbox ATM flow with its "successful card".
async function payWithTestCard(page: Page) {
  await page.getByText("Thanh toán bằng thẻ ATM").click({ timeout: 30_000 });
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await page.locator("input[name=cardNumber]").fill("9704000000000018");
  await page.locator("input[name=cardIssueDate]").fill("03/07");
  await page.locator("input[name=cardFullName]").fill("NGUYEN VAN A");
  await page.locator("input[name=numberPhone]").fill("0912345678");
  await page.getByRole("button", { name: "Thanh Toán" }).click();
  await page.getByPlaceholder("Mã xác thực (OTP)").fill("OTP", { timeout: 30_000 });
  await page.getByRole("button", { name: "Tiếp tục" }).click();
}
