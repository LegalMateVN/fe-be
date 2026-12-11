import { expect, test } from "@playwright/test";

import {
  accountantSession,
  adminSession,
  API_URL,
  createApprovedLawyer,
  deleteUserByEmail,
  uniqueSuffix,
  useSession,
  type ApprovedLawyer,
  type Session,
} from "./helpers";

// Fee programmes for lawyers (accountant-voucher.md § B8 L2): the admin
// makes one for a list of lawyers, the lawyer sees it on every page of the
// portal and on their services (500,000 at 5% → 475,000 (95%), then 10% →
// 450,000 (90%)), the accountant only looks, and the admin ends it. What a
// client is charged, the per-lawyer limit and the notices are in the
// backend's fee-promotion.e2e-spec.ts.
test.describe.serial("lawyer fee programmes", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-fee-programme-lawyer-${suffix}@example.com`;
  const name = `Tháng thử ${suffix}`;

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let standard: number;

  test.beforeAll(async ({ request }) => {
    test.setTimeout(120_000);
    admin = adminSession();
    const headers = { Authorization: `Bearer ${admin.token}` };
    standard = (
      await (await request.get(`${API_URL}/admin/platform-settings`, { headers })).json()
    ).data.platformFeePercent;
    const set = await request.patch(`${API_URL}/admin/platform-settings`, {
      headers,
      data: { platformFeePercent: 10 },
    });
    expect(set.ok()).toBeTruthy();

    lawyer = await createApprovedLawyer(request, admin, {
      name: `Luật sư Ưu đãi ${suffix}`,
      email: lawyerEmail,
      province: `Tỉnh E2E ${suffix}`,
      practiceAreaSlugs: ["dat-dai"],
    });
    const areas: { id: number; slug: string }[] = (
      await (await request.get(`${API_URL}/practice-areas`)).json()
    ).data;
    const service = await request.post(`${API_URL}/lawyers/me/services`, {
      headers: { Authorization: `Bearer ${lawyer.session.token}` },
      data: {
        practiceAreaId: areas.find((area) => area.slug === "dat-dai")!.id,
        name: "Tư vấn tranh chấp đất đai",
        allowsCall: false,
        durationMinutes: 60,
        price: 500_000,
      },
    });
    expect(service.ok()).toBeTruthy();
  });

  test.afterAll(async ({ request }) => {
    await request.patch(`${API_URL}/admin/platform-settings`, {
      headers: { Authorization: `Bearer ${admin.token}` },
      data: { platformFeePercent: standard },
    });
    await deleteUserByEmail(request, admin, lawyerEmail);
  });

  test("the admin makes a programme for a list of lawyers", async ({ page }) => {
    await useSession(page, admin);
    await page.goto("/admin/fee-promotions");
    await page.getByTestId("fee-promotion-new").click();

    const form = page.getByTestId("fee-promotion-form");
    await form.getByLabel("Tên chương trình").fill(name);
    await form.getByLabel("Phí nền tảng (%)").fill("5");
    await form.getByLabel("Số phiên tối đa mỗi luật sư").fill("3");
    await expect(form).toContainText("Phải thấp hơn phí chuẩn hiện tại (10%).");
    await form
      .getByLabel("Email luật sư")
      .fill(`${lawyerEmail}\nkhong-ton-tai-${suffix}@example.com`);
    await page.screenshot({ path: "test-results/fee-promotion-form.png" });
    await page.getByTestId("fee-promotion-submit").click();

    const created = page.getByTestId("fee-promotion-created");
    await expect(created).toContainText(`Đã tạo chương trình “${name}”.`);
    await expect(created).toContainText(`khong-ton-tai-${suffix}@example.com`);

    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row).toContainText("5%");
    await expect(row).toContainText("Luật sư được chọn");
    await expect(row).toContainText("Tối đa 3 phiên mỗi luật sư");
    await expect(row).toContainText("1 luật sư · 0 phiên");
    await expect(row).toContainText("Đang chạy");
    await page.screenshot({ path: "test-results/fee-promotion-list.png", fullPage: true });

    await row.getByRole("button", { name: "Luật sư" }).click();
    await expect(page.getByTestId("fee-promotion-lawyers")).toContainText(lawyerEmail);
  });

  test("the lawyer sees it on the portal and on their services", async ({ page }) => {
    await useSession(page, lawyer.session);
    await page.goto("/lawyer/services");

    const card = page.getByTestId("fee-promotion-card");
    await expect(card).toContainText(`Chương trình “${name}”: phí nền tảng chỉ 5%`);
    await expect(card).toContainText("Sau đó phí là 10%.");
    await expect(card).toContainText("Áp dụng cho tối đa 3 phiên của bạn, còn 3 phiên.");
    // A lawyer approved by the helper has no new-lawyer fee.
    await expect(page.getByTestId("new-lawyer-fee-card")).toHaveCount(0);

    const receive = page.getByTestId("service-you-receive");
    await expect(receive).toContainText("475.000");
    await expect(receive).toContainText(`(95%) theo chương trình “${name}” đến`);
    await expect(receive).toContainText("(còn 3 phiên), sau đó 450.000");
    await page.screenshot({ path: "test-results/fee-promotion-lawyer.png", fullPage: true });

    await page.goto("/lawyer/earnings");
    await expect(page.getByTestId("fee-promotion-card")).toBeVisible();
  });

  test("the accountant sees it but can neither make nor end one", async ({ page }) => {
    await useSession(page, accountantSession());
    await page.goto("/admin/fee-promotions");
    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row).toContainText("Đang chạy");
    await expect(page.getByTestId("fee-promotion-new")).toHaveCount(0);
    await expect(row.getByRole("button", { name: "Kết thúc" })).toHaveCount(0);
  });

  test("the admin ends it, and the lawyer's card goes", async ({ page }) => {
    await useSession(page, admin);
    await page.goto("/admin/fee-promotions");
    const row = page.getByRole("row").filter({ hasText: name });
    await row.getByRole("button", { name: "Kết thúc" }).click();
    await expect(page.getByTestId("fee-promotion-end-dialog")).toContainText(
      "Các phiên đã thuê giữ nguyên phí.",
    );
    await page.getByTestId("fee-promotion-end-confirm").click();
    await expect(row).toContainText("Đã kết thúc");
    await expect(row).toContainText("Kết thúc sớm bởi");

    await useSession(page, lawyer.session);
    await page.goto("/lawyer/services");
    await expect(page.getByTestId("service-you-receive")).toContainText(
      "Bạn nhận được 450.000",
    );
    await expect(page.getByTestId("fee-promotion-card")).toHaveCount(0);
  });
});
