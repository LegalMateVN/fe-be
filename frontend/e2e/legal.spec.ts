import { expect, test } from "@playwright/test";

import {
  adminSession,
  API_URL,
  apiLogin,
  deleteUserByEmail,
  STRONG_PASSWORD,
  uniqueSuffix,
  useSession,
} from "./helpers";

// The legal documents (backend/src/modules/legal): readable by anyone,
// agreed to at sign-up — never ticked in advance, and refused by the
// backend too without it — and listed on the account page with the
// agreement on record.
test.describe("terms of use and privacy policy", () => {
  const email = `e2e-legal-${uniqueSuffix()}@example.com`;
  const account = {
    name: "Khách Điều Khoản",
    email,
    phone: "0912345678",
    password: STRONG_PASSWORD,
    dateOfBirth: "1995-05-05",
  };

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, adminSession(), email);
  });

  test("each document reads on its own page, figures filled in", async ({
    page,
  }) => {
    for (const [slug, title] of [
      ["terms-of-use", "Điều khoản sử dụng"],
      ["privacy-policy", "Chính sách bảo mật"],
      ["lawyer-terms", "Quy định dành cho luật sư"],
    ]) {
      await page.goto(`/legal/${slug}`);
      const document = page.getByTestId("legal-document");
      await expect(document.getByRole("heading", { level: 1 })).toHaveText(
        title,
      );
      await expect(document).not.toContainText("{{");
    }
    // The terms quote the live platform fee rules, e.g. the cancel cutoff.
    await page.goto("/legal/terms-of-use");
    await expect(page.getByTestId("legal-document")).toContainText(
      /trước giờ hẹn/,
    );
  });

  test("the sign-up form asks for the agreement and links the documents", async ({
    page,
  }) => {
    await page.goto("/register");
    const box = page.getByTestId("register-accept-terms");
    await expect(box).not.toBeChecked();

    // The documents open in a new tab, so the form keeps what was typed.
    const popup = page.waitForEvent("popup");
    await page.getByRole("link", { name: "Điều khoản sử dụng" }).click();
    const terms = await popup;
    await terms.waitForURL("**/legal/terms-of-use");
    await expect(terms.getByTestId("legal-document")).toContainText(
      "Điều khoản sử dụng",
    );
    await terms.close();

    // Not ticked: nothing is sent, and the form says why.
    let sent = false;
    page.on("request", (request) => {
      if (request.url().endsWith("/auth/register")) sent = true;
    });
    await page.locator('input[type="text"]').fill(account.name);
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="tel"]').fill(account.phone);
    await page.locator('input[type="date"]').fill(account.dateOfBirth);
    await page.locator('input[type="password"]').nth(0).fill(STRONG_PASSWORD);
    await page.locator('input[type="password"]').nth(1).fill(STRONG_PASSWORD);
    await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
    await expect(
      page.getByText("Bạn cần đồng ý với các điều khoản để đăng ký."),
    ).toBeVisible();
    expect(sent).toBe(false);

    // A lawyer agrees to the rules for lawyers as well.
    await page.goto("/lawyer/register");
    await expect(
      page.getByRole("link", { name: "Quy định dành cho luật sư" }),
    ).toBeVisible();
  });

  test("the backend refuses a sign-up without the agreement", async ({
    request,
  }) => {
    for (const acceptTerms of [undefined, false]) {
      const response = await request.post(`${API_URL}/auth/register`, {
        data: { ...account, acceptTerms },
      });
      expect(response.status()).toBe(400);
      expect((await response.json()).message).toContain(
        "Điều khoản sử dụng và Chính sách bảo mật",
      );
    }
  });

  test("the account menu leads to the documents and the agreement on record", async ({
    page,
    request,
  }) => {
    const registered = await request.post(`${API_URL}/auth/register`, {
      data: { ...account, acceptTerms: true },
    });
    expect(registered.ok()).toBe(true);
    await useSession(page, await apiLogin(request, email, STRONG_PASSWORD));

    // Not part of the personal information page...
    await page.goto("/profile");
    await expect(page.getByTestId("legal-documents-section")).toHaveCount(0);
    // ...but an item of its own in the account menu.
    await page.getByRole("button", { name: account.name }).click();
    await page.getByRole("menuitem", { name: "Điều khoản & chính sách" }).click();
    await page.waitForURL("**/legal");
    const section = page.getByTestId("legal-documents-section");
    await expect(section).toContainText("Bạn đã đồng ý phiên bản");
    // A client's list has no rules for lawyers.
    await expect(
      section.getByRole("link", { name: "Điều khoản sử dụng" }),
    ).toBeVisible();
    await expect(
      section.getByRole("link", { name: "Quy định dành cho luật sư" }),
    ).toHaveCount(0);
  });
});
