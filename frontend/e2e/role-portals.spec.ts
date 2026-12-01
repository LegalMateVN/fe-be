import { expect, test } from "@playwright/test";

import {
  adminSession,
  API_URL,
  apiLogin,
  deleteUserByEmail,
  STRONG_PASSWORD,
  uniqueSuffix,
  userSession,
  useSession,
  type Session,
} from "./helpers";

// The public site is the client's interface (phase2-data-model.md §2): a
// lawyer or an admin still signed in (the browser reopened with the token
// alive) who types one of its addresses lands in their own area — on the
// matching page when that area has one.
test.describe("each role stays in its own area", () => {
  test("an admin is sent from the public site to the admin area", async ({ page }) => {
    await useSession(page, adminSession());

    for (const path of ["/", "/lawyers", "/wallet", "/login"]) {
      await page.goto(path);
      await page.waitForURL("**/admin/dashboard");
    }
    await page.goto("/profile");
    await page.waitForURL("**/admin/account");
    // The admin has an AI assistant of their own (staff-ai-assistant.md).
    await page.goto("/assistant");
    await page.waitForURL("**/admin/assistant");
  });

  test.describe("a lawyer", () => {
    const lawyerEmail = `e2e-portal-${uniqueSuffix()}@example.com`;
    let lawyer: Session;

    test.beforeAll(async ({ request }) => {
      test.setTimeout(90_000); // apiLogin may wait out the login throttle
      const register = await request.post(`${API_URL}/auth/register-lawyer`, {
        data: {
          acceptTerms: true,
          name: "Luật sư Cổng Riêng",
          email: lawyerEmail,
          phone: "0912345678",
          password: STRONG_PASSWORD,
          dateOfBirth: "1988-04-12",
        },
      });
      expect(register.ok()).toBeTruthy();
      lawyer = await apiLogin(request, lawyerEmail, STRONG_PASSWORD);
    });

    test.afterAll(async ({ request }) => {
      await deleteUserByEmail(request, adminSession(), lawyerEmail);
    });

    test("is sent from the public site to the matching portal page", async ({ page }) => {
      await useSession(page, lawyer);

      const cases: [string, string][] = [
        ["/", "/lawyer/profile"],
        ["/lawyers", "/lawyer/profile"],
        // The same AI assistant in the lawyer's own area (PR #92).
        ["/assistant", "/lawyer/assistant"],
        ["/register", "/lawyer/profile"],
        ["/consultations", "/lawyer/consultations"],
        ["/messages", "/lawyer/messages"],
        ["/wallet/topup", "/lawyer/wallet"],
        ["/wallet/withdraw", "/lawyer/withdraw"],
        ["/profile", "/lawyer/account"],
      ];
      for (const [from, to] of cases) {
        await page.goto(from);
        await page.waitForURL((url) => url.pathname === to);
      }
    });
  });

  test("a client keeps the public site", async ({ page }) => {
    await useSession(page, userSession());
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Trợ lý AI" }).first()).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/");

    // And can't sit on a sign-in page while signed in.
    await page.goto("/lawyer/login");
    await page.waitForURL((url) => url.pathname === "/");
  });
});
