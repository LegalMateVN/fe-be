import { expect, test } from "@playwright/test";

import { startConsultationInThePast } from "./db";
import {
  adminSession,
  API_URL,
  apiLogin,
  createApprovedLawyer,
  deleteUserByEmail,
  STRONG_PASSWORD,
  uniqueSuffix,
  useSession,
  type ApprovedLawyer,
} from "./helpers";

// The lawyer's earnings page (phase2-data-model.md §6). It reads money
// three other parts wrote, so what matters here is that the page keeps the
// wallet's two buckets apart from what the consultations add up to, and
// that a row links back to the consultation it came from.
//
// The spec makes its own lawyer with two consultations: one completed just
// now (its earning waits out the dispute window: "released") and one
// accepted for later (the client's money still in escrow: "held"). It used
// to read the demo lawyer, whose booked consultations had all taken place
// a few days after the demo data was seeded, leaving the "held" tab empty.
test.describe("lawyer earnings", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-earnings-lawyer-${suffix}@example.com`;
  const clientEmail = `e2e-earnings-client-${suffix}@example.com`;
  let lawyer: ApprovedLawyer;

  test.beforeAll(async ({ request }) => {
    // Two logins on top of the run's others may wait out the login limit.
    test.setTimeout(180_000);
    const admin = adminSession();
    lawyer = await createApprovedLawyer(request, admin, {
      name: `Luật sư Thu Nhập ${suffix}`,
      email: lawyerEmail,
      province: `Tỉnh E2E ${suffix}`,
      practiceAreaSlugs: ["lao-dong"],
    });
    const lawyerHeaders = { Authorization: `Bearer ${lawyer.session.token}` };
    const areas: { id: number; slug: string }[] = (
      await (await request.get(`${API_URL}/practice-areas`)).json()
    ).data;
    const service = await request.post(`${API_URL}/lawyers/me/services`, {
      headers: lawyerHeaders,
      data: {
        practiceAreaId: areas.find((area) => area.slug === "lao-dong")!.id,
        name: "Tư vấn hợp đồng lao động",
        allowsCall: false,
        durationMinutes: 60,
        price: 300_000,
      },
    });
    expect(service.ok()).toBe(true);
    const serviceId: number = (await service.json()).data.services[0].id;
    const day = new Date();
    day.setDate(day.getDate() + 2);
    const at = (hours: number) =>
      new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours);
    await request.post(`${API_URL}/lawyers/me/availabilities`, {
      headers: lawyerHeaders,
      data: {
        windows: [{ startAt: at(9).toISOString(), endAt: at(11).toISOString() }],
      },
    });

    await request.post(`${API_URL}/auth/register`, {
      data: {
        acceptTerms: true,
        name: `Khách Thu Nhập ${suffix}`,
        email: clientEmail,
        phone: "0912345678",
        password: STRONG_PASSWORD,
        dateOfBirth: "1995-05-05",
      },
    });
    const client = await apiLogin(request, clientEmail, STRONG_PASSWORD);
    await request.post(
      `${API_URL}/admin/wallets/users/${client.user.id}/adjustments`,
      {
        headers: { Authorization: `Bearer ${admin.token}` },
        data: { amount: 600_000, note: "Nạp tiền thử nghiệm" },
      },
    );
    const booked = await request.post(`${API_URL}/consultations`, {
      headers: { Authorization: `Bearer ${client.token}` },
      data: {
        serviceId,
        startAt: at(9).toISOString(),
        problemDescription: "Hợp đồng lao động hết hạn.",
      },
    });
    expect(booked.ok()).toBe(true);
    const slug: string = (await booked.json()).data.slug;
    await request.post(`${API_URL}/lawyer/consultations/${slug}/accept`, {
      headers: lawyerHeaders,
    });
    // The second one, accepted and still to come: its money stays held.
    const later = await request.post(`${API_URL}/consultations`, {
      headers: { Authorization: `Bearer ${client.token}` },
      data: {
        serviceId,
        startAt: at(10).toISOString(),
        problemDescription: "Thêm một câu hỏi về bảo hiểm xã hội.",
      },
    });
    expect(later.ok()).toBe(true);
    const accepted = await request.post(
      `${API_URL}/lawyer/consultations/${(await later.json()).data.slug}/accept`,
      { headers: lawyerHeaders },
    );
    expect(accepted.ok()).toBe(true);
    await startConsultationInThePast(slug);
    // The outcome completes the first: its earning is released to wait out
    // earningHoldHours before it reaches the wallet.
    const completed = await request.post(
      `${API_URL}/lawyer/consultations/${slug}/summary`,
      {
        headers: lawyerHeaders,
        data: {
          summary: "Đã trao đổi về hợp đồng lao động hết hạn.",
          legalBasis: "Điều 20 Bộ luật Lao động 2019.",
          recommendations: "Đề nghị ký hợp đồng mới.",
        },
      },
    );
    expect(completed.ok()).toBe(true);
  });

  test.afterAll(async ({ request }) => {
    const admin = adminSession();
    await deleteUserByEmail(request, admin, lawyerEmail);
    await deleteUserByEmail(request, admin, clientEmail);
  });

  test("shows the buckets, the totals and a row per consultation", async ({
    page,
  }) => {
    await useSession(page, lawyer.session);
    await page.goto("/lawyer/earnings");

    // Every tile reports a number, including zero.
    for (const testId of [
      "earnings-available",
      "earnings-pending",
      "earnings-total",
      "earnings-fee",
    ]) {
      await expect(page.getByTestId(testId)).toContainText("₫");
    }
    // The consultation is a row, and it opens the consultation behind it.
    const rows = page.getByTestId("earnings-list").getByRole("link");
    await expect(rows.first()).toBeVisible();
    const href = await rows.first().getAttribute("href");
    expect(href).toMatch(/^\/lawyer\/consultations\/[0-9a-f-]{36}$/);

    // The tabs filter by where the money sits.
    await page.getByRole("tab", { name: "Đang giữ" }).click();
    await expect(page.getByTestId("earnings-list")).toContainText("Đang giữ");
    await page.getByRole("tab", { name: "Đang chờ" }).click();
    await expect(page.getByTestId("earnings-list")).toContainText(
      "Chờ hết hạn khiếu nại",
    );

    // And the page links to where the money actually leaves.
    await page.getByRole("link", { name: "Rút tiền" }).first().click();
    await page.waitForURL("**/lawyer/withdraw");
  });

  test("is closed to clients", async ({ request }) => {
    test.setTimeout(90_000); // apiLogin may wait out the login throttle
    const admin = adminSession();
    const email = `e2e-earnings-${Date.now()}@example.com`;
    const registered = await request.post(`${API_URL}/auth/register`, {
      data: {
        acceptTerms: true,
        name: "Khách Thu Nhập",
        email,
        phone: "0912345678",
        password: STRONG_PASSWORD,
        dateOfBirth: "1995-01-01",
      },
    });
    expect(registered.ok()).toBe(true);
    try {
      const client = await apiLogin(request, email, STRONG_PASSWORD);
      // The portal is the lawyer's; a client is sent to their own area.
      const denied = await request.get(`${API_URL}/lawyer/earnings/summary`, {
        headers: { Authorization: `Bearer ${client.token}` },
      });
      expect(denied.status()).toBe(403);
    } finally {
      await deleteUserByEmail(request, admin, email);
    }
  });
});
