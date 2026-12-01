import { expect, test, type Page } from "@playwright/test";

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
  type Session,
} from "./helpers";

// Step 7b of phase2-data-model.md through the UI: after a completed
// consultation the client reports the lawyer and disputes it, the lawyer
// sees the dispute, and an admin dismisses the report and upholds the
// dispute with a partial refund. 300,000 with the 10% fee: 270,000 to the
// lawyer, 30,000 to the platform; a 100,000 refund takes 90,000 back from
// the lawyer and 10,000 from the platform.
test.describe.serial("reports and disputes", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-dispute-lawyer-${suffix}@example.com`;
  const lawyerName = `Luật sư Khiếu Nại ${suffix}`;
  const clientEmail = `e2e-dispute-client-${suffix}@example.com`;
  const clientName = `Khách Khiếu Nại ${suffix}`;
  const disputeText = `Luật sư chỉ trả lời chung chung, không xem giấy tờ tôi gửi (${suffix}).`;
  const reportText = `Luật sư nói chuyện thiếu tôn trọng trong buổi tư vấn (${suffix}).`;

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let slug: string;
  let clientPage: Page;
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
        name: "Tư vấn tranh chấp lao động",
        allowsCall: true,
        durationMinutes: 60,
        price: 300_000,
      },
    });
    const serviceId: number = (await service.json()).data.services[0].id;
    const day = new Date();
    day.setDate(day.getDate() + 2);
    const at = (hours: number) =>
      new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours);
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
      data: { serviceId, startAt: at(9).toISOString(), problemDescription: "Công ty nợ lương." },
    });
    slug = (await booked.json()).data.slug;
    await request.post(`${API_URL}/lawyer/consultations/${slug}/accept`, { headers: lawyerHeaders });
    await startConsultationInThePast(slug);
    const completed = await request.post(`${API_URL}/lawyer/consultations/${slug}/summary`, {
      headers: lawyerHeaders,
      data: {
        summary: "Đã trao đổi về việc công ty nợ lương.",
        legalBasis: "Điều 94 Bộ luật Lao động 2019.",
        recommendations: "Gửi đơn tới hoà giải viên lao động.",
      },
    });
    expect(completed.ok()).toBe(true);

    clientPage = await (await browser.newContext()).newPage();
    await useSession(clientPage, client);
    adminPage = await (await browser.newContext()).newPage();
    await useSession(adminPage, admin);
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, lawyerEmail);
    await deleteUserByEmail(request, admin, clientEmail);
    await clientPage?.context().close();
    await adminPage?.context().close();
  });

  // §3.4: completing it issued the client's VAT invoice for the full price.
  test("the client finds the invoice and looks it up by its code", async () => {
    await clientPage.goto(`/consultations/${slug}`);
    const section = clientPage.getByTestId("invoice-section");
    const row = section.getByTestId("invoice-row");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Đã phát hành");
    await expect(row).toContainText("300.000");
    const pdfHref = await row.getByRole("link", { name: "Xem hóa đơn" }).getAttribute("href");
    const code = pdfHref!.match(/\/invoices\/lookup\/([A-Z0-9]+)\/pdf/)![1];

    const pdf = await clientPage.request.get(pdfHref!);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

    // The QR code's link, without an account.
    const guest = await clientPage.context().browser()!.newPage();
    await guest.goto(`/invoices/lookup?code=${code.toLowerCase()}`);
    const summary = guest.getByTestId("invoice-summary");
    await expect(summary).toContainText(clientName);
    await expect(summary).toContainText("Tư vấn tranh chấp lao động");
    await expect(summary).toContainText("272.727");
    await expect(summary).toContainText("27.273");
    await guest.getByLabel("Mã tra cứu").fill("KHONGCOMA2");
    await guest.getByRole("button", { name: "Tra cứu" }).click();
    await expect(guest.getByText("Không tìm thấy hóa đơn với mã tra cứu này")).toBeVisible();
    await guest.close();
  });

  test("the client reports the lawyer and disputes the consultation", async () => {
    await clientPage.goto(`/consultations/${slug}`);
    const section = clientPage.getByTestId("reports-section");
    await expect(section).toContainText("bạn có thể khiếu nại đến");

    await section.getByRole("button", { name: "Báo cáo luật sư" }).click();
    let dialog = clientPage.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Vi phạm, thái độ" }).click();
    await dialog.getByLabel("Mô tả cụ thể").fill("Quá ngắn");
    await dialog.getByRole("button", { name: "Gửi báo cáo" }).click();
    await expect(dialog.getByRole("alert")).toContainText("ít nhất 20 ký tự");
    await dialog.getByLabel("Mô tả cụ thể").fill(reportText);
    await dialog.getByRole("button", { name: "Gửi báo cáo" }).click();
    await expect(dialog).toBeHidden();
    await expect(section.getByTestId("consultation-report")).toContainText("Chờ xử lý");

    await section.getByRole("button", { name: "Khiếu nại, yêu cầu hoàn tiền" }).click();
    dialog = clientPage.getByRole("dialog");
    await expect(dialog).toContainText("300.000");
    await dialog.getByLabel("Buổi tư vấn chưa đạt ở điểm nào?").fill(disputeText);
    await dialog.getByRole("button", { name: "Gửi khiếu nại" }).click();
    await expect(dialog).toBeHidden();
    await expect(clientPage.getByTestId("consultation-status")).toHaveText("Đang khiếu nại");
    await expect(section.getByTestId("consultation-report")).toHaveCount(2);
    // One dispute per consultation.
    await expect(section.getByRole("button", { name: "Khiếu nại, yêu cầu hoàn tiền" })).toHaveCount(0);
  });

  test("the lawyer is told and sees the dispute, not the report", async ({ browser }) => {
    const lawyerPage = await browser.newPage();
    await useSession(lawyerPage, lawyer.session);
    await lawyerPage.goto("/lawyer/consultations");
    await lawyerPage.getByRole("button", { name: "Thông báo" }).click();
    await lawyerPage
      .getByRole("menuitem")
      .filter({ hasText: `${clientName} khiếu nại buổi tư vấn` })
      .click();
    await lawyerPage.waitForURL(`**/lawyer/consultations/${slug}`);
    await expect(lawyerPage.getByTestId("consultation-notice")).toContainText("đang khiếu nại");
    await expect(lawyerPage.getByTestId("consultation-report")).toHaveCount(1);
    await expect(lawyerPage.getByTestId("consultation-report")).toContainText(disputeText);
    await expect(lawyerPage.getByText(reportText)).toHaveCount(0);
    await lawyerPage.close();
  });

  test("an admin dismisses the report", async () => {
    await adminPage.goto("/admin/reports");
    await adminPage.getByPlaceholder(/email/).fill(clientEmail);
    const rows = adminPage.getByTestId("admin-report");
    await expect(rows).toHaveCount(2);
    await rows.filter({ hasText: reportText }).click();
    await adminPage.waitForURL(/\/admin\/reports\/\d+$/);

    const decision = adminPage.getByTestId("report-decision");
    await decision.getByRole("radio", { name: /^Bác bỏ/ }).click();
    await decision.getByRole("button", { name: "Xác nhận quyết định" }).click();
    await expect(decision.getByRole("alert")).toContainText("Vui lòng ghi phản hồi");
    await decision.getByLabel(/^Phản hồi/).fill("Không đủ cơ sở, đã nghe lại cuộc gọi.");
    await decision.getByRole("button", { name: "Xác nhận quyết định" }).click();
    await expect(adminPage.getByText(/^Đã xử lý lúc/)).toBeVisible();
  });

  test("an admin upholds the dispute with a partial refund", async () => {
    await adminPage.goto("/admin/reports");
    await adminPage.getByPlaceholder(/email/).fill(clientEmail);
    await adminPage.getByTestId("admin-report").filter({ hasText: disputeText }).click();
    await adminPage.waitForURL(/\/admin\/reports\/\d+$/);

    const decision = adminPage.getByTestId("report-decision");
    await decision.getByRole("button", { name: "Nhận xử lý" }).click();
    await expect(decision.getByRole("button", { name: "Nhận xử lý" })).toHaveCount(0);
    await decision.getByRole("radio", { name: /^Chấp nhận, hoàn tiền/ }).click();
    await decision.getByLabel("Số tiền hoàn (VND)").fill("100000");
    await expect(decision.getByTestId("refund-split")).toContainText(/hoàn 90\.000.*hoàn 10\.000.*nhận 180\.000/);
    await decision.getByLabel(/^Phản hồi/).fill("Luật sư chưa xem giấy tờ, hoàn một phần.");
    await decision.getByRole("button", { name: "Xác nhận quyết định" }).click();
    await expect(adminPage.getByText(/^Đã xử lý lúc/)).toBeVisible();
    await expect(adminPage.getByTestId("consultation-report")).toContainText("Đã hoàn 100.000");
  });

  test("the client gets the refund and both answers", async () => {
    await clientPage.goto(`/consultations/${slug}`);
    await expect(clientPage.getByTestId("consultation-status")).toHaveText("Hoàn thành");
    const reports = clientPage.getByTestId("consultation-report");
    await expect(reports.filter({ hasText: disputeText })).toContainText("Đã hoàn 100.000");
    await expect(reports.filter({ hasText: reportText })).toContainText("Bác bỏ");
    await expect(reports.filter({ hasText: reportText })).toContainText("Không đủ cơ sở");
    // The partial refund replaced the invoice with one for what was paid.
    const invoices = clientPage.getByTestId("invoice-row");
    await expect(invoices).toHaveCount(2);
    await expect(invoices.first()).toContainText("Đã phát hành");
    await expect(invoices.first()).toContainText("200.000");
    await expect(invoices.last()).toContainText("Đã bị thay thế");

    await clientPage.goto("/wallet");
    await expect(clientPage.getByTestId("wallet-balance")).toContainText("100.000");
  });

  test("an admin finds both invoices, the replacement counted", async () => {
    await adminPage.goto("/admin/invoices");
    await adminPage.getByPlaceholder("Tên, email người mua").fill(clientEmail);
    const rows = adminPage.getByTestId("invoice-table-row");
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText("Đã phát hành");
    await expect(rows.first()).toContainText("200.000");
    await expect(rows.last()).toContainText("Đã bị thay thế");
    const cards = adminPage.getByTestId("invoice-summary-cards");
    await expect(cards).toContainText("trên tổng 2 hóa đơn");
    await expect(cards).toContainText("181.818");
    // Only a live invoice can be resent.
    await expect(rows.first().getByRole("button", { name: "Gửi lại email" })).toBeVisible();
    await expect(rows.last().getByRole("button", { name: "Gửi lại email" })).toHaveCount(0);
  });

  test("the lawyer keeps the rest, withdrawable at once", async ({ browser }) => {
    const lawyerPage = await browser.newPage();
    await useSession(lawyerPage, lawyer.session);
    await lawyerPage.goto(`/lawyer/consultations/${slug}`);
    await expect(lawyerPage.getByTestId("consultation-notice")).toContainText("hoàn 100.000");
    await lawyerPage.goto("/lawyer/wallet");
    await expect(lawyerPage.getByTestId("wallet-balance")).toContainText("180.000");
    await expect(lawyerPage.getByTestId("wallet-pending")).toContainText("0");
    await lawyerPage.close();
  });
});
