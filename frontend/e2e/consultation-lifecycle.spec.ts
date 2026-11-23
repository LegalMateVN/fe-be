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

// Step 4b of phase2-data-model.md through the UI: the lawyer answers
// requests and cancels, the client follows them on "Lịch hẹn của tôi" and
// cancels too, and the notifications lead to each side's page. Starting,
// reminding and completing depend on the clock and are covered by the
// backend's consultation-lifecycle.e2e-spec.ts.
test.describe.serial("following a consultation on both sides", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-lifecycle-lawyer-${suffix}@example.com`;
  const lawyerName = `Luật sư Vòng Đời ${suffix}`;
  const clientEmail = `e2e-lifecycle-client-${suffix}@example.com`;
  const clientName = `Khách Vòng Đời ${suffix}`;
  const serviceName = "Tư vấn tranh chấp lao động";

  // Two days from now, in the browser's (and the machine's) time zone.
  const day = new Date();
  day.setDate(day.getDate() + 2);
  const at = (hours: number, minutes = 0) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let lawyerPage: Page;
  let clientPage: Page;
  // The three requests the client sends, by start hour.
  const slugs: Record<"accepted" | "rejected" | "cancelled", string> = {
    accepted: "",
    rejected: "",
    cancelled: "",
  };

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
        name: serviceName,
        allowsCall: true,
        durationMinutes: 60,
        price: 400_000,
      },
    });
    expect(service.ok()).toBe(true);
    const serviceId: number = (await service.json()).data.services[0].id;
    const window = await request.post(`${API_URL}/lawyers/me/availabilities`, {
      headers: lawyerHeaders,
      data: { windows: [{ startAt: at(8).toISOString(), endAt: at(12).toISOString() }] },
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
    const credited = await request.post(
      `${API_URL}/admin/wallets/users/${client.user.id}/adjustments`,
      {
        headers: { Authorization: `Bearer ${admin.token}` },
        data: { amount: 1_200_000, note: "Nạp tiền thử nghiệm" },
      },
    );
    expect(credited.ok()).toBe(true);

    for (const [key, hour] of [
      ["accepted", 8],
      ["rejected", 9],
      ["cancelled", 10],
    ] as const) {
      const booked = await request.post(`${API_URL}/consultations`, {
        headers: { Authorization: `Bearer ${client.token}` },
        data: {
          serviceId,
          startAt: at(hour).toISOString(),
          problemDescription: `Công ty nợ lương tôi ba tháng (${key}).`,
        },
      });
      expect(booked.ok()).toBe(true);
      slugs[key] = (await booked.json()).data.slug;
    }

    lawyerPage = await (await browser.newContext()).newPage();
    await useSession(lawyerPage, lawyer.session);
    clientPage = await (await browser.newContext()).newPage();
    await useSession(clientPage, client);
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, lawyerEmail);
    await deleteUserByEmail(request, admin, clientEmail);
    await lawyerPage?.context().close();
    await clientPage?.context().close();
  });

  test("the lawyer finds the requests and accepts one", async () => {
    await lawyerPage.goto("/lawyer/profile");
    await lawyerPage.getByRole("link", { name: "Lịch hẹn" }).click();
    await lawyerPage.waitForURL("**/lawyer/consultations");
    const rows = lawyerPage.getByTestId("consultation-row");
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toContainText(clientName);
    await expect(rows.first()).toContainText("Trả lời trước");
    // 400k minus the platform's 10%.
    await expect(rows.first()).toContainText("360.000");

    await lawyerPage.goto(`/lawyer/consultations/${slugs.accepted}`);
    await expect(lawyerPage.getByTestId("consultation-notice")).toContainText(
      "Khách hàng đang chờ bạn xác nhận",
    );
    await lawyerPage.getByRole("button", { name: "Nhận lịch" }).click();
    await expect(lawyerPage.getByTestId("consultation-status")).toHaveText("Đã xác nhận");
    await expect(lawyerPage.getByRole("button", { name: "Huỷ lịch" })).toBeVisible();
  });

  test("the lawyer declines another with a reason", async () => {
    await lawyerPage.goto(`/lawyer/consultations/${slugs.rejected}`);
    await lawyerPage.getByRole("button", { name: "Từ chối" }).click();
    const dialog = lawyerPage.getByRole("dialog");
    await dialog.getByLabel(/^Lý do/).fill("Tôi không nhận vụ việc ở tỉnh khác.");
    await dialog.getByRole("button", { name: "Từ chối" }).click();
    await expect(dialog).toBeHidden();
    await expect(lawyerPage.getByTestId("consultation-status")).toHaveText("Bị từ chối");
    await expect(lawyerPage.getByTestId("consultation-notice")).toContainText(
      "Tôi không nhận vụ việc ở tỉnh khác.",
    );
  });

  test("the client follows them and cancels the last request", async () => {
    // The bell leads to the booking.
    await clientPage.goto("/");
    await clientPage.getByRole("button", { name: "Thông báo" }).click();
    await clientPage
      .getByRole("menuitem")
      .filter({ hasText: `${lawyerName} đã nhận lịch hẹn` })
      .click();
    await clientPage.waitForURL(`**/consultations/${slugs.accepted}`);
    await expect(clientPage.getByTestId("consultation-status")).toHaveText("Đã xác nhận");
    // Still live: the room is where they talk, so there is nothing to book again yet.
    await expect(clientPage.getByTestId("rebook-card")).toBeHidden();

    await clientPage.goto("/consultations");
    const rows = clientPage.getByTestId("consultation-row");
    await expect(rows).toHaveCount(2);
    await clientPage.getByRole("tab", { name: "Đã qua" }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("Bị từ chối");
    await rows.first().click();
    await expect(clientPage.getByTestId("consultation-notice")).toContainText(
      "Đã hoàn 400.000",
    );

    await clientPage.goto(`/consultations/${slugs.cancelled}`);
    await clientPage.getByRole("button", { name: "Huỷ lịch hẹn" }).click();
    const dialog = clientPage.getByRole("dialog");
    await dialog.getByRole("button", { name: "Huỷ lịch hẹn" }).click();
    await expect(dialog).toBeHidden();
    await expect(clientPage.getByTestId("consultation-status")).toHaveText("Đã huỷ");
    await expect(clientPage.getByTestId("consultation-notice")).toContainText(
      "Bạn đã huỷ lịch hẹn này",
    );

    // Only the accepted one is still paid for.
    await clientPage.goto("/wallet");
    await expect(clientPage.getByTestId("wallet-balance")).toContainText("800.000");
  });

  test("the lawyer cancels the accepted one, which needs a reason", async () => {
    await lawyerPage.goto(`/lawyer/consultations/${slugs.accepted}`);
    await lawyerPage.getByRole("button", { name: "Huỷ lịch" }).click();
    const dialog = lawyerPage.getByRole("dialog");
    await dialog.getByRole("button", { name: "Huỷ lịch" }).click();
    await expect(dialog.getByRole("alert")).toContainText("Vui lòng cho khách hàng biết lý do");
    await dialog.getByLabel(/^Lý do/).fill("Tôi phải ra toà đột xuất.");
    await dialog.getByRole("button", { name: "Huỷ lịch" }).click();
    await expect(dialog).toBeHidden();
    await expect(lawyerPage.getByTestId("consultation-status")).toHaveText("Đã huỷ");

    await clientPage.goto(`/consultations/${slugs.accepted}`);
    await expect(clientPage.getByTestId("consultation-notice")).toContainText(
      "Luật sư đã huỷ lịch hẹn này",
    );
    await expect(clientPage.getByTestId("consultation-notice")).toContainText(
      "Tôi phải ra toà đột xuất.",
    );
    await clientPage.goto("/wallet");
    await expect(clientPage.getByTestId("wallet-balance")).toContainText("1.200.000");
  });

  test("the client books the same lawyer again once a consultation is over", async () => {
    await clientPage.goto(`/consultations/${slugs.rejected}`);
    const card = clientPage.getByTestId("rebook-card");
    await expect(card).toContainText("Tư vấn tiếp với luật sư này");
    await card.getByTestId("rebook-open").click();
    await clientPage.waitForURL(`**/lawyers/${lawyer.slug}?**`);
    // Opens on the package the finished consultation used, so the client only
    // picks a new time. Booking itself is consultation-booking.spec.ts.
    const panel = clientPage.locator("#booking");
    // The panel says who filled it in: this came from the consultation, not
    // from the AI assistant.
    await expect(panel).toContainText("gói dịch vụ và hình thức của phiên trước");
    await expect(panel).not.toContainText("Trợ lý AI đã điền sẵn");
    await expect(panel.getByRole("radio", { name: new RegExp(serviceName) })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    // The channel travels too: it was chat only, so the call option is offered
    // but not picked.
    await expect(panel.getByTestId("booking-chat-only")).toHaveAttribute("aria-checked", "true");
    await expect(panel.getByTestId("booking-wants-call")).toHaveAttribute("aria-checked", "false");
  });

  test("each side only sees their own consultations", async ({ request }) => {
    const asClient = await request.get(`${API_URL}/lawyer/consultations/${slugs.accepted}`, {
      headers: { Authorization: `Bearer ${client.token}` },
    });
    expect(asClient.status()).toBe(403);
    const asAdmin = await request.get(`${API_URL}/consultations/${slugs.accepted}`, {
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    expect(asAdmin.status()).toBe(403);
    const badSlug = await request.get(`${API_URL}/consultations/not-a-slug`, {
      headers: { Authorization: `Bearer ${client.token}` },
    });
    expect(badSlug.status()).toBe(404);
  });
});
