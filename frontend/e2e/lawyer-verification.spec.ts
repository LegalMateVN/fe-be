import { expect, test, type Browser, type Page } from "@playwright/test";

import {
  adminSession,
  deleteUserByEmail,
  SAMPLE_PDF,
  SAMPLE_PNG,
  STRONG_PASSWORD,
  uniqueSuffix,
  useSession,
  userSession,
  verificationLink,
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
  const workAddress = `${suffix} Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh`;
  const newWorkAddress = `${suffix} Lê Lợi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh`;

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

  test("registers, confirms the email and signs in on the lawyer pages", async ({
    request,
  }) => {
    const page = lawyerPage;
    await page.goto("/lawyer/register");
    await page.locator('input[type="text"]').fill("Luật sư Kiểm Thử");
    await page.locator('input[type="email"]').fill(lawyerEmail);
    await page.locator('input[type="tel"]').fill("0912345678");
    await page.locator('input[type="date"]').fill("1990-05-20");
    await page.locator('input[type="password"]').nth(0).fill(STRONG_PASSWORD);
    await page.locator('input[type="password"]').nth(1).fill(STRONG_PASSWORD);
    await page.getByTestId("register-accept-terms").check();
    await page.getByRole("button", { name: "Đăng ký", exact: true }).click();

    // No sign-in before the email is confirmed (keycloak-auth.md).
    await expect(page.getByTestId("verification-email-sent")).toContainText(
      lawyerEmail,
    );
    await page.goto(await verificationLink(request, lawyerEmail));
    await page.locator("#kc-info-message a").click();
    // Keycloak's page sends the lawyer back to their own sign-in page.
    await page.waitForURL("**/lawyer/login?verified=1");
    await expect(page.getByRole("status")).toContainText("Email đã được xác nhận");

    await page.locator('input[type="email"]').fill(lawyerEmail);
    await page.locator('input[type="password"]').fill(STRONG_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await page.waitForURL("**/lawyer/profile");
    // The portal's own sidebar, not the public site's header.
    await expect(page.getByRole("link", { name: "Lịch rảnh" })).toBeVisible();
    // Its assistant is the portal's own page (PR #92), not the public
    // site's /assistant.
    await expect(page.getByRole("link", { name: "Trợ lý AI" })).toHaveAttribute(
      "href",
      "/lawyer/assistant",
    );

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

    // A current workplace needs its address; a past one or education doesn't.
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await dialog.getByRole("button", { name: "Công tác" }).click();
    await dialog.getByLabel("Chức danh").fill("Luật sư thành viên");
    await dialog.getByLabel("Nơi công tác", { exact: true }).fill("Công ty Luật Kiểm Thử");
    await dialog.getByLabel("Từ ngày").fill("2017-01-01");
    await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(dialog).toContainText("Vui lòng nhập địa chỉ nơi bạn đang công tác.");
    await dialog.getByLabel("Địa chỉ nơi công tác").fill(workAddress);
    await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(workAddress)).toBeVisible();

    // Rejected by content, not extension: the server checks the file's
    // signature, so an HTML page renamed to .png never gets stored.
    await pickFile(page, "license", {
      name: "fake.png",
      mimeType: "image/png",
      buffer: Buffer.from("<html><script>alert(1)</script></html>"),
    });
    await expect(page.getByText("Chỉ chấp nhận file PDF, JPEG, PNG hoặc WEBP")).toBeVisible();
    await pickFile(page, "license", { ...SAMPLE_PDF, name: "empty.pdf", buffer: Buffer.alloc(0) });
    await expect(page.getByText("File rỗng, vui lòng chọn file khác.")).toBeVisible();
    await expect(page.getByTestId("document-row-license")).not.toContainText(".png");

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
    // The admin checks the workplace address too (and may call to confirm).
    await expect(page.getByText(workAddress)).toBeVisible();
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

  // Everything on an approved profile is what the admin vouched for — the
  // years of experience or the bio too — so nothing is edited directly.
  test("approved lawyer can't edit the profile directly", async () => {
    const page = lawyerPage;
    await page.reload();

    await expect(page.getByTestId("lawyer-status-banner")).toContainText("Đã duyệt");
    await expect(page.getByLabel("Số chứng chỉ hành nghề")).toBeDisabled();
    await expect(page.getByLabel("Số chứng chỉ hành nghề")).toHaveValue(licenseNumber);
    await expect(page.getByLabel("Số năm kinh nghiệm")).toBeDisabled();
    await expect(page.getByLabel("Giới thiệu")).toBeDisabled();
    await expect(page.getByTestId("profile-locked-approved")).toContainText("Cập nhật hồ sơ hành nghề");
    await expect(page.getByRole("button", { name: "Lưu thông tin" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Tải lên" })).toHaveCount(0);
    // Education and work history are reviewed too: no direct edits any more.
    await expect(page.getByText("Học vấn và công tác đã được duyệt.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Thêm", exact: true })).toHaveCount(0);
  });

  test("credential update: rejected, then approved — the old certificate is kept", async () => {
    const newLicense = `${licenseNumber}-NEW`;
    const newPdf = { ...SAMPLE_PDF, name: "chung-chi-moi.pdf" };

    // Lawyer drafts and submits the first request.
    await lawyerPage.reload();
    await draftCredentialUpdate(lawyerPage, newLicense, newWorkAddress, newPdf);

    // Admin sees old → new and rejects it; the live profile is untouched.
    await adminPage.reload();
    const request = adminPage.getByTestId("admin-credential-update");
    await expect(request).toContainText(licenseNumber);
    await expect(request).toContainText(newLicense);
    await expect(request).toContainText("Luật sư 12 năm kinh nghiệm hôn nhân gia đình.");
    await expect(request.getByTestId("credential-new-documents")).toContainText(newPdf.name);
    await expect(request.getByTestId("credential-replaced-documents")).toContainText(SAMPLE_PDF.name);
    await expect(request.getByTestId("credential-new-experiences")).toContainText(newWorkAddress);
    await expect(request.getByTestId("credential-removed-experiences")).toContainText(workAddress);
    await request.getByRole("button", { name: "Từ chối" }).click();
    const rejectDialog = adminPage.getByRole("dialog");
    await rejectDialog.getByLabel("Lý do từ chối").fill("Chứng chỉ mới bị mờ, vui lòng tải lại.");
    await rejectDialog.getByRole("button", { name: "Từ chối" }).click();
    await expect(request).toBeHidden();
    await expect(adminPage.getByTestId("verification-history-item").first()).toContainText("Cập nhật hồ sơ");

    // Lawyer sees why, the profile still shows the old number, and retries.
    await lawyerPage.reload();
    const section = lawyerPage.getByTestId("credential-update-section");
    await expect(section).toContainText("Chứng chỉ mới bị mờ");
    await expect(lawyerPage.getByLabel("Số chứng chỉ hành nghề", { exact: true })).toHaveValue(licenseNumber);
    // The rejected request's entries never reached the profile.
    await expect(lawyerPage.getByText(newWorkAddress)).toHaveCount(0);
    await draftCredentialUpdate(lawyerPage, newLicense, newWorkAddress, newPdf);

    // Admin approves: the new number applies, the old certificate is kept.
    await adminPage.reload();
    await adminPage
      .getByTestId("admin-credential-update")
      .getByRole("button", { name: "Duyệt cập nhật" })
      .click();
    await adminPage.getByRole("alertdialog").getByRole("button", { name: "Duyệt cập nhật" }).click();
    await expect(adminPage.getByTestId("admin-credential-update")).toBeHidden();
    await expect(adminPage.getByText(newLicense)).toBeVisible();
    await expect(adminPage.getByTestId("previous-documents")).toContainText(SAMPLE_PDF.name);

    await lawyerPage.reload();
    await expect(lawyerPage.getByLabel("Số chứng chỉ hành nghề", { exact: true })).toHaveValue(newLicense);
    await expect(lawyerPage.getByLabel("Giới thiệu")).toHaveValue(
      "Luật sư 12 năm kinh nghiệm hôn nhân gia đình.",
    );
    await expect(section).toContainText("đã được duyệt");
    await expect(section.getByTestId("credential-replaced-documents")).toContainText(SAMPLE_PDF.name);
    await expect(lawyerPage.getByTestId("document-row-license")).toContainText(newPdf.name);
    await expect(lawyerPage.getByTestId("previous-documents")).toContainText(SAMPLE_PDF.name);
    // The edited workplace replaced the old one on the profile.
    await expect(lawyerPage.getByText(newWorkAddress).first()).toBeVisible();
    await expect(section.getByTestId("credential-removed-experiences")).toContainText(workAddress);
  });

  test("admin locks the account and the lawyer is signed out", async () => {
    await adminPage.getByRole("button", { name: "Khóa tài khoản" }).click();
    await adminPage
      .getByRole("alertdialog")
      .getByRole("button", { name: "Khóa tài khoản" })
      .click();
    await expect(adminPage.getByRole("alertdialog")).toBeHidden();
    await expect(adminPage.getByText("Đã khóa")).toBeVisible();

    // The next API call is refused (JwtStrategy checks isActive) and the
    // app sends the lawyer back to the lawyer sign-in page. toHaveURL rather
    // than waitForURL: that redirect can abort the reload's own navigation.
    await lawyerPage.reload();
    await expect(lawyerPage).toHaveURL(/\/lawyer\/login$/);

    await adminPage.getByRole("button", { name: "Mở khóa tài khoản" }).click();
    await adminPage
      .getByRole("alertdialog")
      .getByRole("button", { name: "Mở khóa tài khoản" })
      .click();
    await expect(adminPage.getByText("Đã khóa")).toHaveCount(0);
  });
});

// The shared user from global-setup.ts: the lawyer sign-in page refuses
// it (no token, so the session below stays valid) and links to the client
// one, and its session can't open the lawyer area.
test("users sign in on their own page and are kept out of the lawyer area", async ({
  page,
}) => {
  const user = userSession();
  await page.goto("/lawyer/login");
  await page.locator('input[type="email"]').fill(user.user.email);
  await page.locator('input[type="password"]').fill(STRONG_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  const alert = page.getByRole("alert").filter({ hasText: "tài khoản khách hàng" });
  await expect(alert).toBeVisible();
  await alert.getByRole("link", { name: "Đi tới trang đăng nhập khách hàng" }).click();
  await page.waitForURL((url) => url.pathname === "/login");

  await useSession(page, user);
  await page.goto("/lawyer/services");
  await page.waitForURL((url) => url.pathname === "/");
});

async function newPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  return context.newPage();
}

type UploadFile = { name: string; mimeType: string; buffer: Buffer };

async function pickFile(page: Page, type: "license" | "bar_card", file: UploadFile) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page
      .getByTestId(`document-row-${type}`)
      .getByRole("button", { name: "Tải lên" })
      .click(),
  ]);
  await chooser.setFiles(file);
}

async function uploadDocument(page: Page, type: "license" | "bar_card", file: UploadFile) {
  await pickFile(page, type, file);
  await expect(page.getByTestId(`document-row-${type}`)).toContainText(file.name);
}

// Starts a profile update that changes the license number and the bio,
// edits the current workplace (new address) and replaces the license
// document, then submits it.
async function draftCredentialUpdate(
  page: Page,
  newLicense: string,
  newWorkAddress: string,
  newPdf: UploadFile,
) {
  const section = page.getByTestId("credential-update-section");
  await section.getByRole("button", { name: "Tạo yêu cầu cập nhật" }).click();
  await section.getByLabel("Số chứng chỉ hành nghề", { exact: true }).fill(newLicense);
  await section.getByLabel("Giới thiệu").fill("Luật sư 12 năm kinh nghiệm hôn nhân gia đình.");
  await section.getByRole("button", { name: "Lưu thay đổi" }).click();
  // Editing an approved entry proposes a new version and removes the old one.
  const currentWorkplace = section
    .getByTestId("credential-update-experiences")
    .getByRole("listitem")
    .filter({ hasText: "Công ty Luật Kiểm Thử" })
    .first();
  await currentWorkplace.getByRole("button", { name: "Sửa" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Địa chỉ nơi công tác").fill(newWorkAddress);
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(currentWorkplace.getByRole("checkbox", { name: "Gỡ" })).toBeChecked();
  await expect(section).toContainText(newWorkAddress);
  await section
    .getByRole("listitem")
    .filter({ hasText: SAMPLE_PDF.name })
    .getByRole("checkbox", { name: "Thay thế" })
    .check();
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    section.getByRole("button", { name: "Tải giấy tờ mới" }).click(),
  ]);
  await chooser.setFiles(newPdf);
  await expect(section).toContainText(newPdf.name);
  await section.getByRole("button", { name: "Gửi duyệt cập nhật" }).click();
  await expect(section).toContainText("Yêu cầu đang chờ quản trị viên duyệt");
}
