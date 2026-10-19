import { expect, test, type Browser, type Page } from "@playwright/test";

import {
  adminSession,
  API_URL,
  apiLogin,
  deleteUserByEmail,
  SAMPLE_PDF,
  SAMPLE_PNG,
  STRONG_PASSWORD,
  uniqueSuffix,
  useSession,
  type Session,
} from "./helpers";

// The whole verification flow (phase2-data-model.md §5) through the UI:
// register as a lawyer → complete the profile → submit → admin rejects →
// lawyer resubmits → admin approves. Steps depend on each other, so they
// run in order with a lawyer page and an admin page open side by side.
test.describe.serial("lawyer verification", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-lawyer-${suffix}@example.com`;
  const licenseNumber = `E2E-${suffix}`;
  const rejectionReason = "Ảnh thẻ luật sư bị mờ, vui lòng tải lại bản rõ nét.";

  let admin: Session;
  let lawyerPage: Page;
  let adminPage: Page;

  test.beforeAll(async ({ browser }) => {
    admin = adminSession();
    lawyerPage = await newPage(browser);
    adminPage = await newPage(browser);
    await useSession(adminPage, admin);
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, lawyerEmail);
    await lawyerPage.context().close();
    await adminPage.context().close();
  });

  test("registers as a lawyer and lands on /lawyer after login", async () => {
    const page = lawyerPage;
    await page.goto("/register");
    await page.getByRole("radio", { name: "Luật sư" }).click();
    await page.locator('input[type="text"]').fill("Luật sư Kiểm Thử");
    await page.locator('input[type="email"]').fill(lawyerEmail);
    await page.locator('input[type="tel"]').fill("0912345678");
    await page.locator('input[type="date"]').fill("1990-05-20");
    await page.locator('input[type="password"]').nth(0).fill(STRONG_PASSWORD);
    await page.locator('input[type="password"]').nth(1).fill(STRONG_PASSWORD);
    await page.getByRole("button", { name: "Đăng ký", exact: true }).click();

    await expect(page.getByText("Hãy đăng nhập để hoàn thiện hồ sơ luật sư")).toBeVisible();
    await page.waitForURL("**/login");

    await page.locator('input[type="email"]').fill(lawyerEmail);
    await page.locator('input[type="password"]').fill(STRONG_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await page.waitForURL("**/lawyer");

    const banner = page.getByTestId("lawyer-status-banner");
    await expect(banner).toContainText("Nháp");
    await expect(banner.locator('[data-done="false"]')).toHaveCount(7);
    await expect(page.getByRole("button", { name: "Gửi duyệt" })).toBeDisabled();
  });

  test("completes the profile and submits it for review", async () => {
    const page = lawyerPage;

    await page.getByLabel("Số chứng chỉ hành nghề").fill(licenseNumber);
    await page.getByLabel("Đoàn luật sư").fill("Đoàn Luật sư TP. Hồ Chí Minh");
    await page.getByLabel("Số năm kinh nghiệm").fill("8");
    await page.getByLabel("Tỉnh/thành phố").fill("TP. Hồ Chí Minh");
    await page.getByLabel("Giới thiệu").fill("Luật sư 8 năm kinh nghiệm tranh chấp đất đai.");
    await page.getByRole("button", { name: "Dân sự" }).click();
    await page.getByRole("button", { name: "Đất đai" }).click();
    await page.getByRole("button", { name: "Lưu thông tin" }).click();
    await expect(page.getByText("Đã lưu thông tin hành nghề.")).toBeVisible();

    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Bằng cấp").fill("Cử nhân Luật");
    await dialog.getByLabel("Trường/cơ sở đào tạo").fill("ĐH Luật TP. Hồ Chí Minh");
    await dialog.getByLabel("Từ ngày").fill("2012-09-01");
    await dialog.getByLabel("Đến ngày").fill("2016-06-30");
    await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Cử nhân Luật")).toBeVisible();

    await uploadDocument(page, "license", SAMPLE_PDF);
    await uploadDocument(page, "bar_card", SAMPLE_PNG);

    const banner = page.getByTestId("lawyer-status-banner");
    await expect(banner.locator('[data-done="true"]')).toHaveCount(7);
    await page.getByRole("button", { name: "Gửi duyệt" }).click();
    await expect(banner).toContainText("Chờ duyệt");
    await expect(page.getByLabel("Số chứng chỉ hành nghề")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Lưu thông tin" })).toHaveCount(0);
  });

  test("admin sees the submission and rejects it with a reason", async () => {
    const page = adminPage;
    await page.goto("/admin/lawyers");
    await expect(page.getByTestId("pending-lawyer-count")).toBeVisible();
    await expect(page.getByTestId("notification-unread-count")).toBeVisible();

    await page.getByPlaceholder("Tìm theo tên, email hoặc số chứng chỉ...").fill(licenseNumber);
    const row = page.getByRole("row", { name: new RegExp(licenseNumber) });
    await expect(row).toContainText("Chờ duyệt");
    await row.getByRole("link", { name: "Duyệt" }).click();
    await page.waitForURL(/\/admin\/lawyers\/\d+$/);

    await expect(page.getByText(SAMPLE_PDF.name)).toBeVisible();
    // A document opens in a new tab through a signed, short-lived URL. The
    // image is used here: headless Chromium has no PDF viewer and turns a
    // PDF tab into a download.
    const barCard = page.getByRole("listitem").filter({ hasText: SAMPLE_PNG.name });
    const [documentTab] = await Promise.all([
      page.context().waitForEvent("page"),
      barCard.getByRole("button", { name: "Xem" }).click(),
    ]);
    await documentTab.waitForURL(/\/lawyers\/documents\/raw-file\?token=/);
    await expect(documentTab.locator("img")).toBeVisible();
    await documentTab.close();

    await page.getByRole("button", { name: "Từ chối" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Lý do từ chối").fill("ngắn");
    await dialog.getByRole("button", { name: "Từ chối" }).click();
    await expect(dialog.getByText("Lý do từ chối phải từ 10 đến 1000 ký tự.")).toBeVisible();
    await dialog.getByLabel("Lý do từ chối").fill(rejectionReason);
    await dialog.getByRole("button", { name: "Từ chối" }).click();
    await expect(dialog).toBeHidden();

    await expect(page.getByTestId("verification-history-item")).toHaveCount(1);
    await expect(page.getByTestId("verification-history-item")).toContainText(rejectionReason);
    await expect(page.getByRole("button", { name: "Duyệt hồ sơ" })).toHaveCount(0);
  });

  test("lawyer is notified, sees the reason and resubmits", async () => {
    const page = lawyerPage;
    await page.reload();

    const banner = page.getByTestId("lawyer-status-banner");
    await expect(banner).toContainText("Bị từ chối");
    await expect(banner).toContainText(rejectionReason);

    await expect(page.getByTestId("notification-unread-count")).toHaveText("1");
    await page.getByRole("button", { name: "Thông báo" }).click();
    await expect(page.getByRole("menuitem").first()).toContainText(rejectionReason);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Gửi duyệt lại" }).click();
    await expect(banner).toContainText("Chờ duyệt");
  });

  test("admin approves the resubmitted profile", async () => {
    const page = adminPage;
    await page.reload();

    await page.getByRole("button", { name: "Duyệt hồ sơ" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Duyệt hồ sơ" }).click();

    await expect(page.getByText("Đã duyệt").first()).toBeVisible();
    await expect(page.getByTestId("verification-history-item")).toHaveCount(2);
  });

  test("approved lawyer keeps the credentials locked but can edit the rest", async () => {
    const page = lawyerPage;
    await page.reload();

    await expect(page.getByTestId("lawyer-status-banner")).toContainText("Đã duyệt");
    await expect(page.getByLabel("Số chứng chỉ hành nghề")).toBeDisabled();
    await expect(page.getByLabel("Số chứng chỉ hành nghề")).toHaveValue(licenseNumber);
    await expect(page.getByText("Liên hệ quản trị viên nếu cần thay đổi")).toBeVisible();
    await expect(page.getByRole("button", { name: "Tải lên" })).toHaveCount(0);

    await page.getByLabel("Giới thiệu").fill("Luật sư 9 năm kinh nghiệm tranh chấp đất đai.");
    await page.getByRole("button", { name: "Lưu thông tin" }).click();
    await expect(page.getByText("Đã lưu thông tin hành nghề.")).toBeVisible();
  });
});

test("regular users are kept out of the lawyer area", async ({ page, request }) => {
  const email = `e2e-user-${uniqueSuffix()}@example.com`;
  const admin = adminSession();
  await request.post(`${API_URL}/auth/register`, {
    data: {
      name: "Người dùng Kiểm Thử",
      email,
      phone: "0912345678",
      password: STRONG_PASSWORD,
      dateOfBirth: "2000-01-01",
    },
  });
  try {
    await useSession(page, await apiLogin(request, email, STRONG_PASSWORD));
    await page.goto("/lawyer");
    await page.waitForURL((url) => url.pathname === "/");
  } finally {
    await deleteUserByEmail(request, admin, email);
  }
});

async function newPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  return context.newPage();
}

async function uploadDocument(
  page: Page,
  type: "license" | "bar_card",
  file: { name: string; mimeType: string; buffer: Buffer },
) {
  const row = page.getByTestId(`document-row-${type}`);
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    row.getByRole("button", { name: "Tải lên" }).click(),
  ]);
  await chooser.setFiles(file);
  await expect(row).toContainText(file.name);
}
