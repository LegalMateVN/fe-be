import { expect, test, type Page } from "@playwright/test";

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

// Step 3 of phase2-data-model.md through the UI: an approved lawyer sets up
// services and open hours, and users find them on the search page. Steps
// build on each other, so they run in order on one lawyer page.
test.describe.serial("lawyer services, open hours and search", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-schedule-${suffix}@example.com`;
  const lawyerName = `Luật sư Lịch ${suffix}`;
  // Unique, so the search page can be filtered down to this lawyer alone.
  const province = `Tỉnh E2E ${suffix}`;

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let page: Page;

  test.beforeAll(async ({ browser, request }) => {
    admin = adminSession();
    lawyer = await createApprovedLawyer(request, admin, {
      name: lawyerName,
      email: lawyerEmail,
      province,
      practiceAreaSlugs: ["dan-su", "dat-dai"],
    });
    page = await browser.newPage();
    await useSession(page, lawyer.session);
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, lawyerEmail);
    await page?.context().close();
  });

  test("adds, checks, edits, switches off and deletes services", async () => {
    await page.goto("/lawyer");
    await page.getByRole("link", { name: "Dịch vụ" }).click();
    await page.waitForURL("**/lawyer/services");
    await expect(page.getByText("Bạn chưa có dịch vụ nào")).toBeVisible();

    // A price outside PlatformSettings' range is refused before saving.
    await page.getByRole("button", { name: "Thêm dịch vụ" }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByLabel("Tên dịch vụ").fill("Tư vấn tranh chấp đất đai");
    await dialog.getByRole("button", { name: "Đất đai" }).click();
    // The service no longer picks a channel; it only says a call may be
    // hired (§3.1), and the client chooses when booking.
    await dialog.getByTestId("service-allows-call").click();
    await dialog.getByRole("button", { name: "90 phút" }).click();
    await dialog.getByLabel("Giá (VNĐ)").fill("1000");
    await dialog.getByRole("button", { name: "Lưu dịch vụ" }).click();
    await expect(dialog.getByRole("alert")).toContainText("Giá phải từ");

    await dialog.getByLabel("Giá (VNĐ)").fill("450000");
    await expect(dialog.getByText(/Bạn nhận được 405\.000.*\(90%\)/)).toBeVisible();
    await dialog.getByRole("button", { name: "Lưu dịch vụ" }).click();
    await expect(dialog).toBeHidden();

    // A second one, kept active for the search below.
    await page.getByRole("button", { name: "Thêm dịch vụ" }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Tên dịch vụ").fill("Hỏi nhanh hợp đồng dân sự");
    await dialog.getByRole("button", { name: "Dân sự" }).click();
    await dialog.getByLabel("Giá (VNĐ)").fill("350000");
    await dialog.getByRole("button", { name: "Lưu dịch vụ" }).click();
    await expect(dialog).toBeHidden();

    const services = page.getByTestId("lawyer-service");
    await expect(services).toHaveCount(2);
    const landService = services.filter({ hasText: "Tư vấn tranh chấp đất đai" });
    await expect(landService).toContainText("90 phút");
    // Writing is always on offer; calling only because of the switch above.
    await expect(landService).toContainText("Nhắn tin");
    await expect(landService).toContainText("Gọi điện");

    await landService.getByRole("button", { name: "Sửa" }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Tên dịch vụ").fill("Tư vấn tranh chấp quyền sử dụng đất");
    await dialog.getByRole("button", { name: "Lưu dịch vụ" }).click();
    await expect(dialog).toBeHidden();
    const renamed = services.filter({ hasText: "Tư vấn tranh chấp quyền sử dụng đất" });
    await expect(renamed).toBeVisible();

    await renamed.getByRole("switch", { name: "Nhận đặt dịch vụ này" }).click();
    await expect(renamed).toContainText("Đã tắt");

    // Never booked, so it can be deleted outright.
    await renamed.getByRole("button", { name: "Xoá" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Xoá dịch vụ" }).click();
    await expect(services).toHaveCount(1);
    await expect(services).toContainText("Hỏi nhanh hợp đồng dân sự");
  });

  test("previews the public page and finds account and wallet inside the portal", async () => {
    // The portal has no way into the public site.
    await expect(page.getByRole("link", { name: "Trang chủ LegalMateVN" })).toHaveCount(0);

    await page.getByRole("link", { name: "Xem trang công khai" }).click();
    await page.waitForURL((url) => url.pathname === "/lawyer/preview");
    await expect(page.getByText("Bạn đang xem trang của mình như khách hàng thấy")).toBeVisible();
    // Outside the portal frame, no link to the real public page, and
    // booking can't be sent.
    await expect(page.getByRole("link", { name: "Lịch rảnh" })).toHaveCount(0);
    await expect(page.locator('a[href^="/lawyers/"]')).toHaveCount(0);
    const booking = page.locator("#booking");
    await expect(booking).toContainText("Hỏi nhanh hợp đồng dân sự");
    await expect(booking).toContainText("Bản xem trước");
    await expect(booking.getByRole("button", { name: "Gửi yêu cầu đặt lịch" })).toBeDisabled();

    await page.getByRole("link", { name: "Thoát chế độ xem" }).click();
    await page.waitForURL("**/lawyer/services");

    // Account settings and the wallet live in the portal too.
    await page.goto("/profile");
    await page.waitForURL("**/lawyer/account");
    await page.goto("/wallet");
    await page.waitForURL("**/lawyer/wallet");
    await expect(page.getByTestId("wallet-pending")).toBeVisible();
    await page.getByRole("link", { name: "Dịch vụ" }).click();
    await page.waitForURL("**/lawyer/services");
    await page.getByRole("link", { name: "Ví của tôi" }).click();
    await page.waitForURL("**/lawyer/wallet");
    await page.getByRole("link", { name: "Dịch vụ" }).click();
    await page.waitForURL("**/lawyer/services");
  });

  test("opens the same hours on several days, refuses an overlap and removes one", async ({
    request,
  }) => {
    await page.getByRole("link", { name: "Lịch rảnh" }).click();
    await page.waitForURL("**/lawyer/schedule");

    const days = [2, 3].map((offset) => {
      const date = new Date();
      date.setDate(date.getDate() + offset);
      return date;
    });
    const dayLabel = new Intl.DateTimeFormat("vi-VN", {
      weekday: "long",
      day: "2-digit",
      month: "2-digit",
    });
    // The calendar shows a month at a time: turn to the day's month first.
    const pickDay = async (day: Date) => {
      const button = page.getByRole("button", { name: dayLabel.format(day), exact: true });
      // The days only get their labels once the page has loaded its
      // settings. isVisible() does not wait, so on a busy machine it said
      // "not this month" too early and the spec turned to the wrong one.
      const shown = await button
        .waitFor({ state: "visible", timeout: 5_000 })
        .then(() => true, () => false);
      if (!shown) {
        const next = page.getByRole("button", { name: "Tháng sau" });
        await ((await next.isEnabled()) ? next : page.getByRole("button", { name: "Tháng trước" })).click();
      }
      await button.click();
    };
    for (const day of days) await pickDay(day);
    await pickTime(page, "Từ", "09:00");
    await pickTime(page, "Đến", "11:00");
    await page.getByRole("button", { name: "Mở cho 2 ngày" }).click();
    await expect(page.getByText("Đã mở khung giờ cho 2 ngày.")).toBeVisible();
    await expect(page.getByTestId("schedule-window")).toHaveCount(2);

    // The public booking panel offers them right away.
    const availability = (
      await (await request.get(`${API_URL}/lawyers/${lawyer.slug}/availability`)).json()
    ).data;
    expect(availability.windows).toHaveLength(2);

    await pickDay(days[0]);
    await pickTime(page, "Từ", "10:00");
    await pickTime(page, "Đến", "12:00");
    await page.getByRole("button", { name: "Mở khung giờ", exact: true }).click();
    await expect(page.getByText("Khung giờ bị trùng với một khung giờ đã mở")).toBeVisible();
    await expect(page.getByTestId("schedule-window")).toHaveCount(2);

    await page.getByRole("button", { name: /^Xoá khung giờ 09:00/ }).first().click();
    await expect(page.getByTestId("schedule-window")).toHaveCount(1);
  });

  test("users find the lawyer on the search page with filters", async ({ browser }) => {
    const guest = await browser.newPage();
    await guest.goto(`/lawyers?province=${encodeURIComponent(province)}`);
    const card = guest.getByRole("article").filter({ hasText: lawyerName });
    await expect(card).toBeVisible();
    await expect(card).toContainText(/Từ 350\.000/);
    await expect(guest.getByText("1 luật sư")).toBeVisible();

    // Its only active service costs 350k, so "under 300k" leaves nobody.
    await guest.getByRole("combobox").filter({ hasText: "Chi phí" }).click();
    await guest.getByRole("option", { name: /^Dưới 300\.000/ }).click();
    await expect(guest.getByText("Không có luật sư phù hợp với bộ lọc.")).toBeVisible();
    await expect(guest).toHaveURL(/price=0-300000/);

    await guest.getByRole("button", { name: "Xoá bộ lọc" }).first().click();
    await guest.getByLabel("Tìm theo tên luật sư...").fill(`Lich ${suffix}`);
    // Accent-insensitive, like the admin search.
    await expect(guest).toHaveURL(new RegExp(`q=Lich`));
    await expect(guest.getByRole("article")).toHaveCount(1);
    await expect(guest.getByRole("article")).toContainText(lawyerName);
    await guest.close();
  });

  test("a card clicked right after typing opens the lawyer, not the list again", async ({
    browser,
  }) => {
    const guest = await browser.newPage();
    await guest.goto(`/lawyers?province=${encodeURIComponent(province)}`);
    const link = guest.locator(`a[href="/lawyers/${lawyer.slug}"]`).first();
    await expect(link).toBeVisible();
    // The lawyer's page takes a moment to load, as on a slow connection, so
    // the search box's 350 ms debounce runs out while the navigation is
    // still under way. It used to router.replace back to the list.
    await guest.route(
      (url) => url.pathname === `/lawyers/${lawyer.slug}`,
      async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.continue();
      },
    );
    await guest.getByLabel("Tìm theo tên luật sư...").fill(`Lich ${suffix}`);
    await link.click();
    await guest.waitForURL(`**/lawyers/${lawyer.slug}`);
    // And it stays there once the debounce has long run out.
    await guest.waitForTimeout(1000);
    expect(new URL(guest.url()).pathname).toBe(`/lawyers/${lawyer.slug}`);
    await guest.close();
  });
});

test("the home page slides to the next lawyers", async ({ page, request }) => {
  const { meta } = await (await request.get(`${API_URL}/lawyers?limit=8`)).json();
  test.skip(meta.totalPages < 2, "needs more than 8 approved lawyers (npm run seed:demo)");

  await page.goto("/");
  const grid = page.getByTestId("home-lawyers-page");
  await expect(grid).toHaveAttribute("data-page", "1");
  const firstOnPage1 = await grid.getByRole("article").first().textContent();

  await page.getByRole("button", { name: "Luật sư trước" }).waitFor({ state: "attached" });
  await expect(page.getByRole("button", { name: "Luật sư trước" })).toBeDisabled();
  await page.getByRole("button", { name: "Xem thêm luật sư" }).click();
  await expect(grid).toHaveAttribute("data-page", "2");
  await expect(grid.getByRole("article").first()).not.toHaveText(firstOnPage1 ?? "");

  await page.getByRole("button", { name: "Luật sư trước" }).click();
  await expect(grid).toHaveAttribute("data-page", "1");
});

test("the home page's side arrows sit beside the lawyers, between the rows", async ({
  page,
  request,
}) => {
  const { meta } = await (await request.get(`${API_URL}/lawyers?limit=8`)).json();
  test.skip(meta.totalPages < 2, "needs more than 8 approved lawyers (npm run seed:demo)");

  for (const width of [1280, 1536]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const grid = page.getByTestId("home-lawyers-page");
    const cards = grid.getByRole("article");
    await expect(cards).toHaveCount(8);
    // Measure once the page has finished sliding in.
    await grid.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const next = page.getByRole("button", { name: "Xem thêm luật sư" });
    await expect(next).toBeVisible();

    const arrow = (await next.boundingBox())!;
    const topRight = (await cards.nth(3).boundingBox())!;
    const bottomRight = (await cards.nth(7).boundingBox())!;
    expect(arrow.x).toBeGreaterThanOrEqual(topRight.x + topRight.width + 8);
    const gapMiddle = (topRight.y + topRight.height + bottomRight.y) / 2;
    expect(Math.abs(arrow.y + arrow.height / 2 - gapMiddle)).toBeLessThanOrEqual(2);
  }
});

// Waits for the list to close before going on: opening the next select
// while the previous popup is still animating out matches its options.
async function pickTime(page: Page, label: string, time: string) {
  const trigger = page.getByRole("combobox", { name: label, exact: true });
  await trigger.click();
  await page.getByRole("listbox").getByRole("option", { name: time, exact: true }).click();
  await expect(trigger).toContainText(time);
  await expect(page.getByRole("listbox")).toHaveCount(0);
}
