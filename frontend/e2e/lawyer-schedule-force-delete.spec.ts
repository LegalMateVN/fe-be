import { expect, test, type Page } from "@playwright/test";

import { confirmConsultationStartingIn } from "./db";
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

const PRICE = 400_000;
const BALANCE = 1_500_000;
const REASON = "Tôi có lịch xét xử đột xuất.";
const SLOT_MS = 30 * 60_000;

// A lawyer removing open hours that still have bookings in them
// (phase2-data-model.md §3.1): the bookings inside are listed, the lawyer
// gives the clients a reason, and every one is taken back with a full
// refund. One that has started or is past the cut-off keeps the window.
test.describe.serial("removing open hours that have bookings", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-force-window-lawyer-${suffix}@example.com`;
  const clientEmail = `e2e-force-window-client-${suffix}@example.com`;

  // Two days from now, in the browser's (and the machine's) time zone.
  const day = new Date();
  day.setDate(day.getDate() + 2);
  const at = (hours: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours);
  // A window open right now, for a booking about to start.
  const nowStart = new Date(Math.floor(Date.now() / SLOT_MS) * SLOT_MS);
  const nowEnd = new Date(nowStart.getTime() + 8 * SLOT_MS);

  const hhmm = (date: Date) =>
    date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false });
  const deleteButton = (page: Page, start: Date, end: Date) =>
    page.getByRole("button", { name: `Xoá khung giờ ${hhmm(start)} – ${hhmm(end)}` });

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let page: Page;
  const slugs: Record<"accepted" | "requested" | "soon", string> = {
    accepted: "",
    requested: "",
    soon: "",
  };

  test.beforeAll(async ({ browser, request }) => {
    // Two logins on top of the run's others may wait out the login limit.
    test.setTimeout(180_000);
    admin = adminSession();
    lawyer = await createApprovedLawyer(request, admin, {
      name: `Luật sư Đóng Lịch ${suffix}`,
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
        price: PRICE,
      },
    });
    expect(service.ok()).toBe(true);
    const serviceId: number = (await service.json()).data.services[0].id;
    const windows = await request.post(`${API_URL}/lawyers/me/availabilities`, {
      headers: lawyerHeaders,
      data: {
        windows: [
          { startAt: nowStart.toISOString(), endAt: nowEnd.toISOString() },
          { startAt: at(8).toISOString(), endAt: at(12).toISOString() },
        ],
      },
    });
    expect(windows.ok()).toBe(true);

    const registered = await request.post(`${API_URL}/auth/register`, {
      data: {
        acceptTerms: true,
        name: `Khách Đóng Lịch ${suffix}`,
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
        data: { amount: BALANCE, note: "Nạp tiền thử nghiệm" },
      },
    );
    expect(credited.ok()).toBe(true);

    for (const [key, hour] of [
      ["accepted", 8],
      ["requested", 9],
      ["soon", 10],
    ] as const) {
      const booked = await request.post(`${API_URL}/consultations`, {
        headers: { Authorization: `Bearer ${client.token}` },
        data: {
          serviceId,
          startAt: at(hour).toISOString(),
          problemDescription: `Công ty chưa ký hợp đồng lao động với tôi (${key}).`,
        },
      });
      expect(booked.ok()).toBe(true);
      slugs[key] = (await booked.json()).data.slug;
    }
    const accepted = await request.post(
      `${API_URL}/lawyer/consultations/${slugs.accepted}/accept`,
      { headers: lawyerHeaders },
    );
    expect(accepted.ok()).toBe(true);
    // Accepted and starting in 10 minutes, inside the window open now:
    // past the cut-off, so the lawyer can no longer cancel it.
    await confirmConsultationStartingIn(slugs.soon, 10);

    page = await browser.newPage();
    await useSession(page, lawyer.session);
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, lawyerEmail);
    await deleteUserByEmail(request, admin, clientEmail);
    await page?.context().close();
  });

  test("keeps hours with a booking past the cancellation deadline", async () => {
    await page.goto("/lawyer/schedule");
    await expect(page.getByTestId("schedule-window")).toHaveCount(2);

    await deleteButton(page, nowStart, nowEnd).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading")).toHaveText("Xoá khung giờ có lịch hẹn");
    const bookings = dialog.getByTestId("force-delete-bookings").getByRole("listitem");
    await expect(bookings).toHaveCount(1);
    await expect(bookings).toContainText("Đã xác nhận");
    await expect(bookings).toContainText("Không huỷ được nữa");
    await expect(dialog.getByRole("alert")).toContainText("đã quá hạn huỷ");
    await expect(dialog.getByRole("button", { name: "Huỷ 1 lịch hẹn và xoá" })).toBeDisabled();

    await dialog.getByRole("button", { name: "Quay lại" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId("schedule-window")).toHaveCount(2);
  });

  test("takes back the bookings with a reason and refunds the client", async ({ request }) => {
    await deleteButton(page, at(8), at(12)).click();
    const dialog = page.getByRole("dialog");
    const bookings = dialog.getByTestId("force-delete-bookings").getByRole("listitem");
    await expect(bookings).toHaveCount(2);
    await expect(bookings.nth(0)).toContainText("08:00 – 09:00");
    await expect(bookings.nth(0)).toContainText("Đã xác nhận");
    await expect(bookings.nth(1)).toContainText("Chờ xác nhận");
    await expect(bookings.nth(0).getByRole("link")).toHaveAttribute(
      "href",
      `/lawyer/consultations/${slugs.accepted}`,
    );

    // The clients are owed a reason.
    const confirm = dialog.getByRole("button", { name: "Huỷ 2 lịch hẹn và xoá" });
    await confirm.click();
    await expect(dialog.getByRole("alert")).toContainText("lý do");
    await dialog.getByLabel("Lý do (gửi cho khách)").fill(REASON);
    await confirm.click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByText("Đã xoá khung giờ và huỷ 2 lịch hẹn, khách đã được hoàn tiền."),
    ).toBeVisible();
    await expect(page.getByTestId("schedule-window")).toHaveCount(1);

    const clientHeaders = { Authorization: `Bearer ${client.token}` };
    for (const [key, status] of [
      ["accepted", "cancelled"],
      ["requested", "rejected"],
    ] as const) {
      const consultation = (
        await (await request.get(`${API_URL}/consultations/${slugs[key]}`, { headers: clientHeaders })).json()
      ).data;
      expect(consultation).toMatchObject({ status, cancelReason: REASON });
    }
    // Only the booking about to start is still paid for.
    const wallet = (await (await request.get(`${API_URL}/wallets/me`, { headers: clientHeaders })).json()).data;
    expect(wallet.balance).toBe(BALANCE - PRICE);
  });
});
