import { expect, test, type Page } from "@playwright/test";

import { runOutConsultation, startConsultationNow } from "./db";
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
  type Session,
} from "./helpers";

// The admin's consultations screen (phase2-data-model.md §7): a
// consultation past its time with no outcome waits in the overdue queue,
// reached from the finance screen too; its page shows the money, the log,
// the messages and, once it has a report, the way to the reports queue;
// and the admin cancels it with a full refund. Both sides joined the room
// and wrote while it ran, so it is the admin's case rather than the
// no-show run's. 300,000 with the 10% fee: 30,000 to the platform, 270,000
// to the lawyer. The outcome's side (leaving the queue) is in the
// backend's admin-consultations.e2e-spec.ts.
test.describe.serial("admin consultations", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-admin-cons-lawyer-${suffix}@example.com`;
  const lawyerName = `Luật sư Theo Dõi ${suffix}`;
  const clientEmail = `e2e-admin-cons-client-${suffix}@example.com`;
  const clientName = `Khách Theo Dõi ${suffix}`;
  const reportText = `Luật sư đến muộn và không chuẩn bị trước (${suffix}).`;
  const clientMessage = `Chào luật sư, công ty chưa ký hợp đồng với tôi (${suffix}).`;
  const lawyerMessage = `Tôi sẽ xem và trả lời sau (${suffix}).`;
  const cancelReason = `Luật sư vào phòng nhưng không tư vấn gì (${suffix}).`;

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let slug: string;
  let adminPage: Page;

  test.beforeAll(async ({ browser, request }) => {
    // Two logins on top of the run's others may wait out the login limit.
    test.setTimeout(180_000);
    admin = adminSession();
    lawyer = await createApprovedLawyer(request, admin, {
      name: lawyerName,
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
    const serviceId: number = (await service.json()).data.services[0].id;
    const day = new Date();
    day.setDate(day.getDate() + 2);
    const at = (hours: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours);
    await request.post(`${API_URL}/lawyers/me/availabilities`, {
      headers: lawyerHeaders,
      data: { windows: [{ startAt: at(9).toISOString(), endAt: at(11).toISOString() }] },
    });

    await request.post(`${API_URL}/auth/register`, {
      data: {
        acceptTerms: true,
        name: clientName,
        email: clientEmail,
        phone: "0912345678",
        password: STRONG_PASSWORD,
        dateOfBirth: "1995-05-05",
      },
    });
    client = await apiLogin(request, clientEmail, STRONG_PASSWORD);
    await request.post(`${API_URL}/admin/wallets/users/${client.user.id}/adjustments`, {
      headers: { Authorization: `Bearer ${admin.token}` },
      data: { amount: 300_000, note: "Nạp tiền thử nghiệm" },
    });
    const booked = await request.post(`${API_URL}/consultations`, {
      headers: { Authorization: `Bearer ${client.token}` },
      data: { serviceId, startAt: at(9).toISOString(), problemDescription: "Công ty chưa ký hợp đồng." },
    });
    slug = (await booked.json()).data.slug;
    await request.post(`${API_URL}/lawyer/consultations/${slug}/accept`, { headers: lawyerHeaders });
    // Running: both open the room and write — the client's opening and the
    // lawyer's message are what record that each turned up (§4, "Vắng mặt").
    await startConsultationNow(slug);
    const mine = await request.get(`${API_URL}/consultations/${slug}`, {
      headers: { Authorization: `Bearer ${client.token}` },
    });
    const conversationSlug: string = (await mine.json()).data.conversationSlug;
    const say = async (headers: Record<string, string>, content: string) => {
      await request.post(`${API_URL}/conversations/${conversationSlug}/open`, { headers });
      const sent = await request.post(`${API_URL}/conversations/${conversationSlug}/messages`, {
        headers,
        data: { content, clientMessageId: crypto.randomUUID() },
      });
      expect(sent.ok()).toBe(true);
    };
    await say({ Authorization: `Bearer ${client.token}` }, clientMessage);
    await say(lawyerHeaders, lawyerMessage);
    // Then its hour is over and no outcome was sent: overdue.
    await runOutConsultation(slug);

    adminPage = await (await browser.newContext()).newPage();
    await useSession(adminPage, admin);
  });

  test.afterAll(async ({ request }) => {
    // The client first: if a run stops before the admin cancels, the
    // consultation left in progress makes theirs a forced deletion, which
    // cancels and refunds it, and then nothing blocks the lawyer's.
    await deleteUserByEmail(request, admin, clientEmail);
    await deleteUserByEmail(request, admin, lawyerEmail);
    await adminPage?.context().close();
  });

  test("the finance screen leads to the overdue queue", async () => {
    await adminPage.goto("/admin/finance");
    await adminPage.getByTestId("finance-overdue").getByRole("link", { name: "Xem danh sách" }).click();
    await adminPage.waitForURL("**/admin/consultations?tab=overdue");
    await expect(adminPage.getByRole("tab", { name: /Quá giờ chưa có kết quả/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(adminPage.getByTestId("overdue-count")).toBeVisible();

    await adminPage.getByPlaceholder(/email/).fill(clientEmail);
    const row = adminPage.getByTestId("admin-consultation");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Quá giờ, chưa có kết quả");
    await expect(row).toContainText(`${clientName} · ${clientEmail}`);
    await expect(row).toContainText(lawyerName);
  });

  test("the full list filters by status and money", async () => {
    await adminPage.goto("/admin/consultations");
    await adminPage.getByPlaceholder(/email/).fill(clientEmail);
    const rows = adminPage.getByTestId("admin-consultation");
    await expect(rows).toHaveCount(1);

    await adminPage.getByRole("combobox").filter({ hasText: "Trạng thái" }).click();
    await adminPage.getByRole("option", { name: "Hoàn thành" }).click();
    await expect(adminPage.getByText("Không có phiên nào khớp bộ lọc.")).toBeVisible();
    await adminPage.getByRole("combobox").filter({ hasText: "Hoàn thành" }).click();
    await adminPage.getByRole("option", { name: "Chờ kết quả" }).click();
    await expect(rows).toHaveCount(1);
    await adminPage.getByRole("combobox").filter({ hasText: "Tiền" }).click();
    await adminPage.getByRole("option", { name: "Đã hoàn khách" }).click();
    await expect(rows).toHaveCount(0);

    // Those filters belong to the full list: the overdue tab ignores them.
    await adminPage.getByRole("tab", { name: /Quá giờ chưa có kết quả/ }).click();
    await expect(rows).toHaveCount(1);
    await expect(adminPage.getByRole("combobox").filter({ hasText: "Đã hoàn khách" })).toHaveCount(0);
  });

  test("an overdue consultation's page shows the money and the log", async () => {
    await adminPage.goto(`/admin/consultations/${slug}`);
    await expect(adminPage.getByRole("heading", { name: "Tư vấn hợp đồng lao động" })).toBeVisible();
    await expect(adminPage.getByTestId("consultation-notice")).toContainText("chưa gửi kết quả tư vấn");
    const money = adminPage.getByTestId("consultation-money");
    await expect(money).toContainText("300.000");
    await expect(money).toContainText("Phí nền tảng (10%)");
    await expect(money).toContainText("30.000");
    await expect(money).toContainText("270.000");
    const log = adminPage.getByTestId("consultation-log").getByRole("listitem");
    // Booked by the client, accepted by the lawyer, both joined the room
    // (the test started it in the database, not through the log). Not an
    // exact count: the consultation is deliberately past its end, so the
    // per-minute cron may well have added its "send the outcome" reminder
    // by now.
    await expect(log.nth(3)).toBeVisible();
    await expect(log.nth(0)).toContainText("Chờ xác nhận");
    await expect(log.nth(0)).toContainText("Khách hàng");
    await expect(log.nth(1)).toContainText("Chờ xác nhận → Đã xác nhận");
    await expect(log.nth(1)).toContainText("Luật sư");
    await expect(log.nth(2)).toContainText("Khách vào phòng chat");
    await expect(log.nth(3)).toContainText("Luật sư có mặt (nhắn tin hoặc gọi)");

    // The lawyer did turn up, so it is the admin's call, on the messages.
    const panel = adminPage.getByTestId("admin-overdue");
    await expect(panel).toContainText("Luật sư đã có mặt (nhắn tin hoặc gọi) lúc");
    const transcript = adminPage.getByTestId("admin-transcript");
    await expect(transcript.getByRole("listitem")).toHaveCount(2);
    await expect(transcript.getByRole("listitem").nth(0)).toContainText(clientMessage);
    await expect(transcript.getByRole("listitem").nth(1)).toContainText(lawyerMessage);
    // The one thing to act on.
    await expect(adminPage.getByTestId("admin-consultation-detail").getByRole("button")).toHaveText([
      "Huỷ và hoàn tiền cho khách",
    ]);
  });

  test("a report on it leads to the reports queue and back", async ({ request }) => {
    const reported = await request.post(`${API_URL}/consultations/${slug}/reports`, {
      headers: { Authorization: `Bearer ${client.token}` },
      data: { category: "misconduct", description: reportText },
    });
    expect(reported.ok()).toBe(true);

    await adminPage.goto(`/admin/consultations/${slug}`);
    await expect(adminPage.getByTestId("consultation-report")).toContainText(reportText);
    await adminPage.getByRole("link", { name: "Mở báo cáo" }).click();
    await adminPage.waitForURL(/\/admin\/reports\/\d+$/);
    await adminPage.getByRole("link", { name: "Xem phiên tư vấn" }).click();
    await adminPage.waitForURL(`**/admin/consultations/${slug}`);
    await expect(adminPage.getByTestId("consultation-status")).toHaveText("Chờ kết quả");
  });

  test("the admin cancels it with a reason, and the client is refunded", async ({ request }) => {
    await adminPage.goto(`/admin/consultations/${slug}`);
    await adminPage.getByRole("button", { name: "Huỷ và hoàn tiền cho khách" }).click();
    const dialog = adminPage.getByRole("dialog");
    await expect(dialog).toContainText("300.000");
    await dialog.getByRole("textbox").fill(cancelReason);
    await dialog.getByRole("button", { name: "Huỷ và hoàn tiền" }).click();
    await expect(dialog).toBeHidden();

    await expect(adminPage.getByTestId("consultation-status")).toHaveText("Đã huỷ");
    await expect(adminPage.getByTestId("settlement-status")).toHaveText("Đã hoàn khách");
    await expect(adminPage.getByTestId("admin-overdue")).toHaveCount(0);
    await expect(adminPage.getByText("Admin", { exact: true }).first()).toBeVisible();

    const wallet = await request.get(`${API_URL}/admin/wallets/users/${client.user.id}`, {
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    expect((await wallet.json()).data.balance).toBe(300_000);
  });
});
