import { expect, test, type Page } from "@playwright/test";

import { makeRunningVoucherCampaign, removeVoucherCampaigns } from "./db";
import {
  accountantSession,
  adminSession,
  API_URL,
  apiLogin,
  createApprovedLawyer,
  creditWallet,
  deleteUserByEmail,
  STRONG_PASSWORD,
  uniqueSuffix,
  useSession,
  type ApprovedLawyer,
  type Session,
} from "./helpers";

// Hiring with a voucher through the UI (accountant-voucher.md § B4 step 4,
// V3): the client types a code at the booking step, the voucher is picked,
// the discount comes off what leaves the wallet, the consultation page
// shows it; cancelling gives the money and the voucher back.
//
// The campaign takes 50.000đ off a 300.000đ service at the standard 10%
// fee, so the discount is capped at the 30.000đ fee (§ B2 layer 3): the
// client pays 270.000đ and the promotion fund 30.000đ.
const CODE_PREFIX = "E2EV";
const PRICE = 300_000;
const DISCOUNT = 30_000;

test.describe.serial("hiring with a voucher", () => {
  const suffix = uniqueSuffix();
  const stamp = Date.now().toString(36).toUpperCase();
  const code = `${CODE_PREFIX}${stamp}`.slice(0, 20);
  const campaignName = `Giảm 50.000đ lần thuê này (e2e ${stamp})`;
  const lawyerEmail = `e2e-voucher-lawyer-${suffix}@example.com`;
  const clientEmail = `e2e-voucher-client-${suffix}@example.com`;
  const serviceName = "Tư vấn hợp đồng có voucher";

  const day = new Date();
  day.setDate(day.getDate() + 2);
  const at = (hours: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours);

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let page: Page;
  let consultationUrl: string;

  test.beforeAll(async ({ browser, request }) => {
    test.setTimeout(180_000);
    admin = adminSession();
    lawyer = await createApprovedLawyer(request, admin, {
      name: `Luật sư Voucher ${suffix}`,
      email: lawyerEmail,
      province: `Tỉnh E2E ${suffix}`,
      practiceAreaSlugs: ["dan-su"],
    });
    const lawyerHeaders = { Authorization: `Bearer ${lawyer.session.token}` };
    const areas: { id: number; slug: string }[] = (
      await (await request.get(`${API_URL}/practice-areas`)).json()
    ).data;
    expect(
      (
        await request.post(`${API_URL}/lawyers/me/services`, {
          headers: lawyerHeaders,
          data: {
            practiceAreaId: areas.find((area) => area.slug === "dan-su")!.id,
            name: serviceName,
            allowsCall: false,
            durationMinutes: 60,
            price: PRICE,
          },
        })
      ).ok(),
    ).toBe(true);
    expect(
      (
        await request.post(`${API_URL}/lawyers/me/availabilities`, {
          headers: lawyerHeaders,
          data: { windows: [{ startAt: at(9).toISOString(), endAt: at(12).toISOString() }] },
        })
      ).ok(),
    ).toBe(true);

    expect(
      (
        await request.post(`${API_URL}/auth/register`, {
          data: {
            acceptTerms: true,
            name: `Khách Voucher ${suffix}`,
            email: clientEmail,
            phone: "0912345678",
            password: STRONG_PASSWORD,
            dateOfBirth: "1995-05-05",
          },
        })
      ).ok(),
    ).toBe(true);
    client = await apiLogin(request, clientEmail, STRONG_PASSWORD);
    expect((await creditWallet(request, client.user.id, PRICE)).ok()).toBe(true);

    // The fund must hold the discount it will pay: the accountant records
    // a transfer, the way it is put in by hand.
    expect(
      (
        await request.post(`${API_URL}/admin/promotion-fund/fundings/manual`, {
          headers: { Authorization: `Bearer ${accountantSession().token}` },
          data: { amount: DISCOUNT, bankReference: `FT-E2E-${stamp}` },
        })
      ).ok(),
    ).toBe(true);
    await makeRunningVoucherCampaign(code, campaignName);

    page = await browser.newPage();
    await useSession(page, client);
  });

  test.afterAll(async ({ request }) => {
    await page?.context().close();
    await deleteUserByEmail(request, admin, lawyerEmail);
    await deleteUserByEmail(request, admin, clientEmail);
    await removeVoucherCampaigns(CODE_PREFIX);
  });

  test("takes the voucher off what the client pays", async () => {
    await page.goto(`/lawyers/${lawyer.slug}`);
    const panel = page.locator("#booking");
    await panel.getByRole("button", { name: "10:00", exact: true }).click();
    await panel.getByPlaceholder(/Tóm tắt sự việc/).fill("Tôi cần xem lại hợp đồng thuê nhà.");
    await panel.getByRole("button", { name: "Gửi yêu cầu đặt lịch" }).click();

    const dialog = page.getByRole("dialog");
    const vouchers = dialog.getByTestId("booking-vouchers");
    await expect(vouchers).toContainText("Bạn chưa có voucher nào dùng được.");
    await expect(dialog.getByTestId("booking-total")).toHaveText(/300\.000/);

    // A code given to the client, typed in right here: saved and picked.
    await vouchers.getByTestId("booking-voucher-code").fill(code.toLowerCase());
    await vouchers.getByRole("button", { name: "Thêm" }).click();
    const option = vouchers.getByTestId("booking-voucher-option").filter({ hasText: campaignName });
    await expect(option).toHaveAttribute("aria-checked", "true");
    await expect(option).toContainText("30.000");
    await expect(dialog.getByTestId("booking-discount")).toHaveText(/−30\.000/);
    await expect(dialog.getByTestId("booking-total")).toHaveText(/270\.000/);
    await expect(dialog.getByTestId("booking-balance")).toHaveText(/300\.000/);
    await page.screenshot({ path: "test-results/voucher-checkout-dialog.png" });

    await dialog.getByRole("button", { name: "Xác nhận và thanh toán" }).click();
    await expect(dialog).toContainText("270.000");
    await dialog.getByRole("link", { name: /Xem lịch hẹn/ }).click();
    await page.waitForURL("**/consultations/**");
    consultationUrl = page.url();

    await expect(page.getByTestId("consultation-discount")).toHaveText(/−30\.000/);
    await expect(page.getByTestId("consultation-price")).toHaveText(/270\.000/);
    await expect(page.getByText(`Giảm giá (voucher ${code})`)).toBeVisible();
  });

  test("gives the money and the voucher back when the client cancels", async () => {
    await page.goto(consultationUrl);
    await page.getByRole("button", { name: "Huỷ lịch hẹn" }).click();
    const confirm = page.getByRole("dialog");
    await expect(confirm).toContainText("270.000");
    await confirm.getByRole("button", { name: "Huỷ lịch hẹn" }).click();
    await expect(confirm).toBeHidden();

    await page.goto("/vouchers");
    await expect(page.getByTestId("voucher-card").filter({ hasText: campaignName })).toBeVisible();
    await page.goto("/wallet");
    await expect(page.getByText("300.000").first()).toBeVisible();
  });
});
