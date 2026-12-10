import { expect, test, type Page } from "@playwright/test";

import { startConsultationMinutesAgo } from "./db";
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

// phase2-data-model.md §4, "Vắng mặt": the lawyer turns up by messaging or
// calling, not by opening the room. Still absent noShowCancelMinutes (10 by
// default) into the consultation, the client may cancel with everything
// back, which counts as the lawyer's no-show for the admins.
test.describe.serial("a lawyer who does not turn up", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-absent-lawyer-${suffix}@example.com`;
  const lawyerName = `Luật sư Vắng Mặt ${suffix}`;
  const clientEmail = `e2e-absent-client-${suffix}@example.com`;
  const clientName = `Khách Chờ Luật Sư ${suffix}`;

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let slug: string;
  let clientPage: Page;

  test.beforeAll(async ({ browser, request }) => {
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
        name: "Tư vấn hợp đồng vay tiền",
        allowsCall: false,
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
      data: { serviceId, startAt: at(9).toISOString(), problemDescription: "Người vay không trả." },
    });
    slug = (await booked.json()).data.slug;
    await request.post(`${API_URL}/lawyer/consultations/${slug}/accept`, { headers: lawyerHeaders });

    clientPage = await (await browser.newContext()).newPage();
    await useSession(clientPage, client);
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, clientEmail);
    await deleteUserByEmail(request, admin, lawyerEmail);
    await clientPage?.context().close();
  });

  test("the client is told when they may give up on the lawyer", async ({ request }) => {
    // Three minutes in: the lawyer only looked at the room, which does not
    // count, so the card says from when the client may cancel.
    await startConsultationMinutesAgo(slug, 3);
    const detail = await request.get(`${API_URL}/lawyer/consultations/${slug}`, {
      headers: { Authorization: `Bearer ${lawyer.session.token}` },
    });
    const conversationSlug: string = (await detail.json()).data.conversationSlug;
    await request.post(`${API_URL}/conversations/${conversationSlug}/open`, {
      headers: { Authorization: `Bearer ${lawyer.session.token}` },
    });

    await clientPage.goto(`/consultations/${slug}`);
    const card = clientPage.getByTestId("lawyer-absence");
    await expect(card).toContainText("Luật sư chưa có mặt");
    await expect(card).toContainText("bạn có thể huỷ lịch hẹn và được hoàn 100%");
    await expect(clientPage.getByTestId("lawyer-absence-cancel")).toHaveCount(0);
  });

  test("ten minutes in, the client cancels and gets everything back", async () => {
    await startConsultationMinutesAgo(slug, 11);
    await clientPage.reload();
    const card = clientPage.getByTestId("lawyer-absence");
    await expect(card).toContainText("300.000");
    await clientPage.getByTestId("lawyer-absence-cancel").click();
    await expect(clientPage.getByRole("alertdialog")).toContainText("vắng mặt");
    await clientPage.getByTestId("lawyer-absence-confirm").click();

    await expect(clientPage.getByTestId("consultation-status")).toHaveText("Đã huỷ");
    await expect(clientPage.getByTestId("consultation-notice")).toContainText(
      "Luật sư không có mặt trong buổi tư vấn",
    );
    await expect(card).toHaveCount(0);
  });

  test("the admin sees the no-show on the lawyer's record", async ({ browser }) => {
    const adminPage = await (await browser.newContext()).newPage();
    await useSession(adminPage, admin);
    await adminPage.goto(`/admin/lawyers/${lawyer.profileId}`);
    await expect(adminPage.getByTestId("admin-lawyer-stats")).toContainText("Lần vắng mặt");
    await expect(adminPage.getByTestId("admin-lawyer-no-shows")).toHaveText("1");
    await adminPage.context().close();
  });
});
