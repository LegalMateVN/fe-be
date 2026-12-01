import { expect, test, type Page } from "@playwright/test";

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

// The lawyer's portal looks for instant requests every 5 seconds and the
// client's waiting page every 3 (no Agora account in the local stack).
const RING_TIMEOUT_MS = 15_000;

const OUTCOME = {
  summary: "Đã tư vấn về việc bị cho nghỉ việc trái luật.",
  legalBasis: "Điều 41 Bộ luật Lao động 2019.",
  recommendations: "Gửi đơn yêu cầu công ty nhận lại làm việc.",
};

// Step 4c through the UI (phase2-data-model.md §4, "Luồng tư vấn ngay"):
// the lawyer turns on "available now" and shows up in the search; the
// client asks from the lawyer's page and waits; the lawyer is rung in the
// portal and accepts, which starts the consultation for both. A declined
// request refunds the client and points them to the other lawyers who
// are available.
test.describe.serial("instant consultations", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-instant-lawyer-${suffix}@example.com`;
  const lawyerName = `Luật sư Tư Vấn Ngay ${suffix}`;
  const clientEmail = `e2e-instant-client-${suffix}@example.com`;
  const clientName = `Khách Tư Vấn Ngay ${suffix}`;
  const problem = `Công ty vừa cho tôi nghỉ việc không báo trước (${suffix}).`;

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let serviceId: number;
  let slug: string;
  let lawyerPage: Page;
  let clientPage: Page;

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
    const areas: { id: number; slug: string }[] = (
      await (await request.get(`${API_URL}/practice-areas`)).json()
    ).data;
    const service = await request.post(`${API_URL}/lawyers/me/services`, {
      headers: { Authorization: `Bearer ${lawyer.session.token}` },
      data: {
        practiceAreaId: areas.find((area) => area.slug === "lao-dong")!.id,
        name: "Tư vấn lao động ngay",
        allowsCall: false,
        durationMinutes: 30,
        price: 200_000,
        allowScheduled: false,
        allowInstant: true,
      },
    });
    expect(service.ok()).toBe(true);
    serviceId = (await service.json()).data.services[0].id;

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
      data: { amount: 400_000, note: "Nạp tiền thử nghiệm" },
    });

    lawyerPage = await (await browser.newContext()).newPage();
    await useSession(lawyerPage, lawyer.session);
    clientPage = await (await browser.newContext()).newPage();
    await useSession(clientPage, client);
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, clientEmail);
    await deleteUserByEmail(request, admin, lawyerEmail);
    await lawyerPage?.context().close();
    await clientPage?.context().close();
  });

  test("the lawyer turns on available now and shows up in the search", async () => {
    // The portal's heartbeat puts them online, which the switch needs.
    await lawyerPage.goto("/lawyer/consultations");
    const sw = lawyerPage.getByTestId("availability-toggle").getByRole("switch");
    await expect(sw).toBeEnabled({ timeout: RING_TIMEOUT_MS });
    await sw.click();
    await expect(sw).toBeChecked();

    await clientPage.goto("/");
    await clientPage.getByRole("button", { name: /Tư vấn ngay/ }).first().click();
    await clientPage.waitForURL("**/lawyers?now=1");
    await expect(clientPage.getByRole("button", { name: "Sẵn sàng tư vấn ngay" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await clientPage.getByPlaceholder("Tìm theo tên luật sư...").fill(lawyerName);
    await expect(clientPage.getByText(lawyerName)).toBeVisible();
  });

  test("the client asks from the lawyer's page and waits", async () => {
    await clientPage.locator(`a[href="/lawyers/${lawyer.slug}"]`).first().click();
    await clientPage.waitForURL(`**/lawyers/${lawyer.slug}`);
    await clientPage.getByRole("button", { name: "Tư vấn ngay", exact: true }).click();
    await clientPage.getByPlaceholder(/Tóm tắt sự việc/).fill(problem);
    await clientPage.getByRole("button", { name: "Gửi yêu cầu tư vấn ngay" }).click();

    const dialog = clientPage.getByRole("dialog");
    await expect(dialog).toContainText("Xác nhận yêu cầu tư vấn ngay");
    await expect(dialog).toContainText("200.000");
    await dialog.getByRole("button", { name: "Gửi yêu cầu" }).click();

    await clientPage.waitForURL(/\/consultations\/[0-9a-f-]{36}$/);
    slug = clientPage.url().split("/").pop()!;
    await expect(clientPage.getByTestId("consultation-status")).toHaveText("Chờ xác nhận");
    await expect(clientPage.getByTestId("consultation-notice")).toContainText(
      "Đang chờ luật sư nhận yêu cầu tư vấn ngay",
    );
    await expect(clientPage.getByTestId("instant-countdown")).toHaveText(/^[12]:\d\d$/);
  });

  test("the lawyer is rung in the portal and accepts", async () => {
    const dialog = lawyerPage.getByTestId("instant-request-dialog");
    await expect(dialog).toBeVisible({ timeout: RING_TIMEOUT_MS });
    await expect(dialog).toContainText(clientName);
    await expect(dialog).toContainText(problem);
    // 200,000 with the 10% fee.
    await expect(dialog).toContainText("180.000");
    await dialog.getByRole("button", { name: "Nhận và bắt đầu" }).click();

    await lawyerPage.waitForURL(`**/lawyer/consultations/${slug}`);
    await expect(lawyerPage.getByTestId("consultation-status")).toHaveText("Đang diễn ra");
    // The messages moved to the messenger; the consultation points there.
    await expect(lawyerPage.getByTestId("open-chat")).toBeVisible();
  });

  test("the client's page moves into the consultation on its own", async () => {
    await expect(clientPage.getByTestId("consultation-status")).toHaveText("Đang diễn ra", {
      timeout: RING_TIMEOUT_MS,
    });
    // And from there the thread is one click away, open for writing.
    await clientPage.getByTestId("open-chat").click();
    await expect(clientPage.getByTestId("chat-input")).toBeEnabled();

    // "Lịch hẹn của tôi" keeps it under its own tab while it is on.
    await clientPage.goto("/consultations");
    const rows = clientPage.getByTestId("consultation-row");
    await expect(rows).toHaveCount(0);
    await clientPage.getByRole("tab", { name: "Đang diễn ra" }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("Đang diễn ra");
  });

  test("the lawyer's list has it under in progress, not upcoming", async () => {
    await lawyerPage.goto("/lawyer/consultations");
    const rows = lawyerPage.getByTestId("consultation-row");
    await lawyerPage.getByRole("tab", { name: "Sắp tới" }).click();
    await expect(lawyerPage.getByText("Chưa có buổi tư vấn nào sắp tới.")).toBeVisible();
    await lawyerPage.getByRole("tab", { name: "Đang diễn ra" }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText(clientName);
  });

  test("the lawyer shows as busy until the consultation is over", async ({ request }) => {
    const profile = `/lawyers/${lawyer.slug}`;
    await clientPage.goto(profile);
    await expect(clientPage.getByText("Đang trong phiên tư vấn").first()).toBeVisible();

    const done = await request.post(`${API_URL}/lawyer/consultations/${slug}/summary`, {
      headers: { Authorization: `Bearer ${lawyer.session.token}` },
      data: OUTCOME,
    });
    expect(done.ok()).toBe(true);
    await clientPage.reload();
    await expect(clientPage.getByText("Sẵn sàng tư vấn ngay").first()).toBeVisible();
  });

  test("a declined request is refunded and points to other lawyers", async ({ request }) => {
    const asked = await request.post(`${API_URL}/consultations/instant`, {
      headers: { Authorization: `Bearer ${client.token}` },
      data: { serviceId, problemDescription: problem },
    });
    expect(asked.ok()).toBe(true);
    const second: string = (await asked.json()).data.slug;
    await clientPage.goto(`/consultations/${second}`);

    const dialog = lawyerPage.getByTestId("instant-request-dialog");
    await expect(dialog).toBeVisible({ timeout: RING_TIMEOUT_MS });
    await dialog.getByRole("button", { name: "Từ chối" }).click();
    await expect(dialog).toBeHidden();

    await expect(clientPage.getByTestId("consultation-status")).toHaveText("Bị từ chối", {
      timeout: RING_TIMEOUT_MS,
    });
    await expect(clientPage.getByTestId("consultation-notice")).toContainText("hoàn");
    await clientPage.getByRole("link", { name: "Tìm luật sư khác đang sẵn sàng" }).click();
    await clientPage.waitForURL("**/lawyers?now=1");
  });
});
