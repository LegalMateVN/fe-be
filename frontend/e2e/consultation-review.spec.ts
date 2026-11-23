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

// Step 7a of phase2-data-model.md through the UI: after a completed
// consultation the client reviews it, the review shows on the lawyer's
// public page and in the lawyer's portal, and an admin can hide it.
test.describe.serial("reviewing a consultation", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-review-lawyer-${suffix}@example.com`;
  const lawyerName = `Luật sư Đánh Giá ${suffix}`;
  const clientEmail = `e2e-review-client-${suffix}@example.com`;
  const clientName = `Khách Đánh Giá ${suffix}`;
  const comment = `Luật sư giải thích rõ ràng, đúng trọng tâm (${suffix}).`;

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let slug: string;
  let clientPage: Page;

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
        name: "Tư vấn hợp đồng thuê nhà",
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
      data: { serviceId, startAt: at(9).toISOString(), problemDescription: "Chủ nhà giữ tiền cọc." },
    });
    slug = (await booked.json()).data.slug;

    // Accepted, held, then completed with the lawyer's outcome.
    await request.post(`${API_URL}/lawyer/consultations/${slug}/accept`, { headers: lawyerHeaders });
    await startConsultationInThePast(slug);
    const completed = await request.post(`${API_URL}/lawyer/consultations/${slug}/summary`, {
      headers: lawyerHeaders,
      data: {
        summary: "Đã trao đổi về tiền cọc.",
        legalBasis: "Điều 328 Bộ luật Dân sự 2015.",
        recommendations: "Gửi văn bản yêu cầu trả cọc.",
      },
    });
    expect(completed.ok()).toBe(true);

    clientPage = await (await browser.newContext()).newPage();
    await useSession(clientPage, client);
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, lawyerEmail);
    await deleteUserByEmail(request, admin, clientEmail);
    await clientPage?.context().close();
  });

  test("the client reviews the completed consultation anonymously", async () => {
    await clientPage.goto(`/consultations/${slug}`);
    const section = clientPage.getByTestId("review-section");
    await expect(section).toContainText("Đánh giá buổi tư vấn");

    await section.getByRole("button", { name: "Gửi đánh giá" }).click();
    await expect(section.getByRole("alert")).toContainText("Vui lòng chọn số sao");

    await section.getByRole("radio", { name: "4 sao" }).click();
    await section.getByLabel("Nhận xét (không bắt buộc)").fill(comment);
    await section.getByText("Đánh giá ẩn danh").click();
    await section.getByRole("button", { name: "Gửi đánh giá" }).click();

    const review = section.getByTestId("consultation-review");
    await expect(review).toContainText("4/5");
    await expect(review).toContainText(comment);
    await expect(review).toContainText("Ẩn danh");
  });

  test("the review shows on the lawyer's public page, without the name", async ({ browser }) => {
    const guest = await browser.newPage();
    await guest.goto(`/lawyers/${lawyer.slug}`);
    await expect(guest.getByText(comment)).toBeVisible();
    await expect(guest.getByText("Dựa trên 1 đánh giá")).toBeVisible();
    await expect(guest.getByText("Người dùng ẩn danh")).toBeVisible();
    // 4 stars fill 4/5 of the row, not all of it.
    const stars = guest
      .getByRole("article")
      .filter({ hasText: comment })
      .getByRole("img", { name: "4 sao" });
    // Against the grey row, which is always exactly five stars wide.
    const grey = await stars.locator(":scope > span").nth(0).boundingBox();
    const amber = await stars.locator(":scope > span").nth(1).boundingBox();
    expect(amber!.width / grey!.width).toBeCloseTo(0.8, 1);

    // Narrowed to a number of stars it doesn't have, then back.
    await guest.getByRole("combobox").filter({ hasText: "Số sao" }).click();
    await guest.getByRole("option", { name: /^5 sao/ }).click();
    await expect(guest.getByText("Không có đánh giá phù hợp với bộ lọc.")).toBeVisible();
    await guest.getByRole("button", { name: "4 sao", exact: true }).click();
    await expect(guest.getByTestId("public-reviews")).toContainText(comment);
    await expect(guest.getByText("Đang hiện 1 đánh giá 4 sao.")).toBeVisible();
    await guest.getByRole("button", { name: "Có nhận xét" }).click();
    await expect(guest.getByTestId("public-reviews")).toContainText(comment);
    await guest.close();
  });

  test("the client changes their mind", async () => {
    const section = clientPage.getByTestId("review-section");
    await section.getByRole("button", { name: "Sửa" }).click();
    await section.getByRole("radio", { name: "5 sao" }).click();
    await section.getByText("Đánh giá ẩn danh").click();
    await section.getByRole("button", { name: "Lưu thay đổi" }).click();
    const review = section.getByTestId("consultation-review");
    await expect(review).toContainText("5/5");
    await expect(review).not.toContainText("Ẩn danh");
  });

  test("the lawyer is told and sees it on the consultation", async ({ browser }) => {
    const lawyerPage = await browser.newPage();
    await useSession(lawyerPage, lawyer.session);
    await lawyerPage.goto("/lawyer/consultations");
    await lawyerPage.getByRole("button", { name: "Thông báo" }).click();
    // Told about the change too.
    await expect(
      lawyerPage.getByRole("menuitem").filter({ hasText: `${clientName} đã sửa đánh giá` }),
    ).toContainText("4 → 5 sao");
    await lawyerPage
      .getByRole("menuitem")
      .filter({ hasText: `${clientName} đã đánh giá 4 sao` })
      .click();
    await lawyerPage.waitForURL(`**/lawyer/consultations/${slug}`);
    await expect(lawyerPage.getByTestId("consultation-review")).toContainText("5/5");
    await expect(lawyerPage.getByTestId("consultation-review")).toContainText(comment);
    await lawyerPage.close();
  });

  test("the lawyer's badge catches up when the bell is opened, without a reload", async ({
    browser,
    request,
  }) => {
    const lawyerPage = await browser.newPage();
    await useSession(lawyerPage, lawyer.session);
    await lawyerPage.goto("/lawyer/consultations");
    const badge = lawyerPage.getByTestId("notification-unread-count");
    await expect(badge).toBeVisible();
    const before = Number(await badge.textContent());

    // The client edits while the lawyer's page is already open.
    const edited = await request.patch(`${API_URL}/consultations/${slug}/review`, {
      headers: { Authorization: `Bearer ${client.token}` },
      data: { comment: `${comment} Cảm ơn luật sư.` },
    });
    expect(edited.ok()).toBe(true);
    await lawyerPage.getByRole("button", { name: "Thông báo" }).click();
    await expect(badge).toHaveText(String(before + 1));
    // Same stars, new comment: said as such, not "5 → 5 sao".
    await expect(
      lawyerPage.getByRole("menuitem").filter({ hasText: `${clientName} đã sửa nhận xét` }),
    ).toHaveCount(1);
    await lawyerPage.close();
  });

  test("an admin hides it, which takes it off the profile", async ({ browser }) => {
    const adminPage = await browser.newPage();
    await useSession(adminPage, admin);
    await adminPage.goto("/admin/reviews");
    // Found by email too, not only by name.
    await adminPage.getByPlaceholder("Tìm theo tên hoặc email khách hàng, luật sư...").fill(clientEmail);
    const row = adminPage.getByTestId("admin-review").filter({ hasText: comment });
    await expect(row).toHaveCount(1);
    // Admins see the real reviewer.
    await expect(row).toContainText(clientEmail);
    await row.getByRole("button", { name: "Ẩn" }).click();
    await adminPage.getByRole("alertdialog").getByRole("button", { name: "Ẩn" }).click();
    await expect(row).toContainText("Đã ẩn");
    await adminPage.close();

    const guest = await browser.newPage();
    await guest.goto(`/lawyers/${lawyer.slug}`);
    await expect(guest.getByText("Chưa có đánh giá nào")).toBeVisible();
    await guest.close();

    await clientPage.reload();
    await expect(clientPage.getByTestId("consultation-review")).toContainText(
      "Đánh giá đã bị quản trị viên ẩn",
    );
  });
});
