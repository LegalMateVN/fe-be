import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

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

// Step 4a of phase2-data-model.md through the UI: a client books an open
// time on a lawyer's page and pays from the wallet, the time drops out of
// the panel and the lawyer is notified. The request stays "requested" with
// its money held until the expiry job (step 4b) refunds it.
test.describe.serial("booking a scheduled consultation", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-booking-lawyer-${suffix}@example.com`;
  const lawyerName = `Luật sư Đặt Lịch ${suffix}`;
  const clientEmail = `e2e-booking-client-${suffix}@example.com`;
  const clientName = `Khách Đặt Lịch ${suffix}`;
  const serviceName = "Tư vấn hợp đồng thuê nhà";
  const problem = "Chủ nhà muốn lấy lại nhà trước hạn hợp đồng, tôi cần làm gì?";

  // 09:00–12:00 two days from now, in the browser's (and the machine's)
  // time zone, so the panel shows the same hours.
  const day = new Date();
  day.setDate(day.getDate() + 2);
  const at = (hours: number, minutes = 0) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let page: Page;

  const adjustWallet = (request: APIRequestContext, amount: number) =>
    request.post(`${API_URL}/admin/wallets/users/${client.user.id}/adjustments`, {
      headers: { Authorization: `Bearer ${admin.token}` },
      data: { amount, note: "Nạp tiền thử nghiệm đặt lịch" },
    });

  test.beforeAll(async ({ browser, request }) => {
    // Two logins on top of the run's others may wait out the login limit.
    test.setTimeout(180_000);
    admin = adminSession();
    lawyer = await createApprovedLawyer(request, admin, {
      name: lawyerName,
      email: lawyerEmail,
      province: `Tỉnh E2E ${suffix}`,
      practiceAreaSlugs: ["dan-su"],
    });
    const lawyerHeaders = { Authorization: `Bearer ${lawyer.session.token}` };
    const areas: { id: number; slug: string }[] = (
      await (await request.get(`${API_URL}/practice-areas`)).json()
    ).data;
    const service = await request.post(`${API_URL}/lawyers/me/services`, {
      headers: lawyerHeaders,
      data: {
        practiceAreaId: areas.find((area) => area.slug === "dan-su")!.id,
        name: serviceName,
        allowsCall: false,
        durationMinutes: 60,
        price: 350_000,
      },
    });
    expect(service.ok()).toBe(true);
    const window = await request.post(`${API_URL}/lawyers/me/availabilities`, {
      headers: lawyerHeaders,
      data: { windows: [{ startAt: at(9).toISOString(), endAt: at(12).toISOString() }] },
    });
    expect(window.ok()).toBe(true);

    const registered = await request.post(`${API_URL}/auth/register`, {
      data: {
        acceptTerms: true,
        name: clientName,
        email: clientEmail,
        phone: "0912345678",
        password: STRONG_PASSWORD,
        dateOfBirth: "1995-05-05",
      },
    });
    expect(registered.ok()).toBe(true);
    client = await apiLogin(request, clientEmail, STRONG_PASSWORD);
    expect((await adjustWallet(request, 100_000)).ok()).toBe(true);

    page = await browser.newPage();
    await useSession(page, client);
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, lawyerEmail);
    await deleteUserByEmail(request, admin, clientEmail);
    await page?.context().close();
  });

  const booking = () => page.locator("#booking");

  // The only open day is picked by default.
  async function pickTenOclock(target: Page) {
    const panel = target.locator("#booking");
    await panel.getByRole("button", { name: "10:00", exact: true }).click();
    await panel.getByPlaceholder(/Tóm tắt sự việc/).fill(problem);
    await panel.getByRole("button", { name: "Gửi yêu cầu đặt lịch" }).click();
  }

  test("sends a guest to sign in and back to the booking panel", async ({ browser }) => {
    const guest = await browser.newPage();
    await guest.goto(`/lawyers/${lawyer.slug}`);
    await pickTenOclock(guest);
    await guest.waitForURL("**/login?next=**");
    expect(new URL(guest.url()).searchParams.get("next")).toBe(
      `/lawyers/${lawyer.slug}#booking`,
    );
    await guest.close();
  });

  test("won't take more than the wallet holds", async () => {
    await page.goto(`/lawyers/${lawyer.slug}`);
    await pickTenOclock(page);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(lawyerName);
    await expect(dialog).toContainText(serviceName);
    await expect(dialog.getByTestId("booking-balance")).toContainText("100.000");
    await expect(dialog.getByRole("alert")).toContainText(/cần thêm 250\.000/);
    await expect(dialog.getByRole("link", { name: "Đến ví của tôi" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Xác nhận và thanh toán" })).toBeDisabled();
    await dialog.getByRole("button", { name: "Quay lại" }).click();
    await expect(dialog).toBeHidden();
  });

  test("books the time once there is enough money, and the time is taken", async ({
    request,
  }) => {
    expect((await adjustWallet(request, 500_000)).ok()).toBe(true);

    // Still picked, with the description, after going back.
    await booking().getByRole("button", { name: "Gửi yêu cầu đặt lịch" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByTestId("booking-balance")).toContainText("600.000");
    await expect(dialog).toContainText("250.000");
    await dialog.getByRole("button", { name: "Xác nhận và thanh toán" }).click();
    await expect(dialog.getByText("Đã gửi yêu cầu đặt lịch")).toBeVisible();
    await expect(dialog).toContainText(`Luật sư ${lawyerName} sẽ xác nhận trước`);
    await expect(dialog).toContainText(/350\.000.*đang được giữ trong ví/);
    await dialog.getByRole("button", { name: "Đóng" }).click();
    await expect(dialog).toBeHidden();

    // 10:00–11:00 is booked, so neither 09:30 nor 10:00 fits an hour any more.
    const panel = booking();
    await expect(panel.getByRole("button", { name: "11:00", exact: true })).toBeVisible();
    await expect(panel.getByRole("button", { name: "10:00", exact: true })).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "09:30", exact: true })).toHaveCount(0);
    await expect(panel.getByPlaceholder(/Tóm tắt sự việc/)).toHaveValue("");
  });

  test("shows the payment in the wallet", async () => {
    await page.goto("/wallet");
    await expect(page.getByTestId("wallet-balance")).toContainText("250.000");
    const latest = page.getByTestId("wallet-history").getByRole("listitem").first();
    await expect(latest).toContainText("Thanh toán phiên tư vấn");
    await expect(latest).toContainText("−350.000");
  });

  test("refuses the same time twice and an empty description", async ({ request }) => {
    const headers = { Authorization: `Bearer ${client.token}` };
    const services: { id: number }[] = (
      await (await request.get(`${API_URL}/lawyers/${lawyer.slug}`)).json()
    ).data.services;
    const again = await request.post(`${API_URL}/consultations`, {
      headers,
      data: { serviceId: services[0].id, startAt: at(10).toISOString(), problemDescription: problem },
    });
    expect(again.status()).toBe(409);

    const empty = await request.post(`${API_URL}/consultations`, {
      headers,
      data: { serviceId: services[0].id, startAt: at(11).toISOString(), problemDescription: "   " },
    });
    expect(empty.status()).toBe(400);
    expect(JSON.stringify(await empty.json())).toContain("Vui lòng mô tả vấn đề cần tư vấn");

    // Only clients book.
    const asLawyer = await request.post(`${API_URL}/consultations`, {
      headers: { Authorization: `Bearer ${lawyer.session.token}` },
      data: { serviceId: services[0].id, startAt: at(11).toISOString(), problemDescription: problem },
    });
    expect(asLawyer.status()).toBe(403);
  });

  test("tells the lawyer about the request", async ({ browser }) => {
    const lawyerPage = await browser.newPage();
    await useSession(lawyerPage, lawyer.session);
    await lawyerPage.goto("/lawyer/services");
    // Unread with the approval notice from createApprovedLawyer.
    await expect(lawyerPage.getByTestId("notification-unread-count")).toHaveText("2");
    await lawyerPage.getByRole("button", { name: "Thông báo" }).click();
    const item = lawyerPage.getByRole("menuitem").filter({ hasText: clientName });
    await expect(item).toContainText(`gửi yêu cầu đặt lịch "${serviceName}"`);
    await expect(item).toContainText("10:00");
    await lawyerPage.close();
  });
});
