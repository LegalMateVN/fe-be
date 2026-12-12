import { expect, test } from "@playwright/test";

import {
  adminSession,
  API_URL,
  createApprovedLawyer,
  deleteUserByEmail,
  uniqueSuffix,
  useSession,
  type ApprovedLawyer,
  type Session,
} from "./helpers";

// The new-lawyer fee (accountant-voucher.md § B8 L1): a lawyer approved now
// sees the lower fee with a countdown on every page of the portal, and
// what they receive per service before and after its end. 500,000 with
// 7% → 465,000 (93%), then 10% → 450,000 (90%). The admin tunes it in the
// settings. What a client is charged, and the three notices, are in the
// backend's new-lawyer-fee.e2e-spec.ts.
test.describe.serial("new-lawyer fee", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-new-fee-lawyer-${suffix}@example.com`;

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let settings: {
    platformFeePercent: number;
    newLawyerFeePercent: number;
    newLawyerPromoHours: number;
  };

  test.beforeAll(async ({ request }) => {
    test.setTimeout(120_000);
    admin = adminSession();
    const headers = { Authorization: `Bearer ${admin.token}` };
    settings = (
      await (await request.get(`${API_URL}/admin/platform-settings`, { headers })).json()
    ).data;
    // The figures this spec reads, whatever the local database says.
    const set = await request.patch(`${API_URL}/admin/platform-settings`, {
      headers,
      data: { platformFeePercent: 10, newLawyerFeePercent: 7, newLawyerPromoHours: 72 },
    });
    expect(set.ok()).toBeTruthy();

    lawyer = await createApprovedLawyer(
      request,
      admin,
      {
        name: `Luật sư Mới ${suffix}`,
        email: lawyerEmail,
        province: `Tỉnh E2E ${suffix}`,
        practiceAreaSlugs: ["lao-dong"],
      },
      { keepNewLawyerFee: true },
    );
    const areas: { id: number; slug: string }[] = (
      await (await request.get(`${API_URL}/practice-areas`)).json()
    ).data;
    const service = await request.post(`${API_URL}/lawyers/me/services`, {
      headers: { Authorization: `Bearer ${lawyer.session.token}` },
      data: {
        practiceAreaId: areas.find((area) => area.slug === "lao-dong")!.id,
        name: "Tư vấn hợp đồng lao động",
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
      data: {
        platformFeePercent: settings.platformFeePercent,
        newLawyerFeePercent: settings.newLawyerFeePercent,
        newLawyerPromoHours: settings.newLawyerPromoHours,
      },
    });
    await deleteUserByEmail(request, admin, lawyerEmail);
  });

  test("the lawyer sees the lower fee, its countdown and what they receive", async ({
    page,
  }) => {
    await useSession(page, lawyer.session);
    await page.goto("/lawyer/services");

    const card = page.getByTestId("new-lawyer-fee-card");
    await expect(card).toContainText("Ưu đãi thành viên mới: phí nền tảng chỉ 7%");
    await expect(card).toContainText("Sau thời điểm đó phí là 10%.");
    // 72 hours from the approval: two days and some.
    await expect(card).toContainText(/2 ngày \d{2}:\d{2}:\d{2}/);

    const receive = page.getByTestId("service-you-receive");
    await expect(receive).toContainText("465.000");
    await expect(receive).toContainText("(93%) đến");
    await expect(receive).toContainText("sau đó 450.000");
    await expect(receive).toContainText("(90%)");

    // On every page of the portal, not only the services.
    await page.goto("/lawyer/earnings");
    await expect(page.getByTestId("new-lawyer-fee-card")).toBeVisible();

    await card.getByRole("link").click();
    await expect(page).toHaveURL(/\/lawyer\/services$/);
  });

  test("the admin tunes the offer in the settings", async ({ page }) => {
    await useSession(page, admin);
    await page.goto("/admin/settings");

    const fee = page.getByLabel("Phí ưu đãi cho luật sư mới");
    await expect(fee).toHaveValue("7");
    await expect(page.getByLabel("Thời gian ưu đãi sau khi duyệt hồ sơ (0 = tắt)")).toHaveValue("72");

    // Above the standard fee: refused before it reaches the backend.
    await fee.fill("12");
    await page.getByRole("button", { name: "Lưu cài đặt" }).click();
    await expect(page.getByText("Phí ưu đãi không được lớn hơn phí nền tảng")).toBeVisible();
  });
});
