import { expect, test } from "@playwright/test";

import {
  adminSession,
  API_URL,
  apiLogin,
  STRONG_PASSWORD,
  useSession,
} from "./helpers";

// The lawyer's earnings page (phase2-data-model.md §6). It reads money
// three other parts wrote, so what matters here is that the page keeps the
// wallet's two buckets apart from what the consultations add up to, and
// that a row links back to the consultation it came from.
const DEMO_LAWYER = "bui.quang.huy@demo.legalmate.vn";
const DEMO_PASSWORD = "Demo@123";

test.describe("lawyer earnings", () => {
  test("shows the buckets, the totals and a row per consultation", async ({
    page,
    request,
  }) => {
    const lawyer = await apiLogin(request, DEMO_LAWYER, DEMO_PASSWORD);
    await useSession(page, lawyer);
    await page.goto("/lawyer/earnings");

    // Every tile reports a number, including zero.
    for (const testId of [
      "earnings-available",
      "earnings-pending",
      "earnings-total",
      "earnings-fee",
    ]) {
      await expect(page.getByTestId(testId)).toContainText("₫");
    }

    // The demo lawyer has completed consultations, so the list has rows
    // and each one opens the consultation behind it.
    const rows = page.getByTestId("earnings-list").getByRole("link");
    await expect(rows.first()).toBeVisible();
    const href = await rows.first().getAttribute("href");
    expect(href).toMatch(/^\/lawyer\/consultations\/[0-9a-f-]{36}$/);

    // The tabs filter by where the money sits.
    await page.getByRole("tab", { name: "Đang giữ" }).click();
    await expect(page.getByTestId("earnings-list")).toContainText("Đang giữ");

    // And the page links to where the money actually leaves.
    await page.getByRole("link", { name: "Rút tiền" }).first().click();
    await page.waitForURL("**/lawyer/withdraw");
  });

  test("is closed to clients", async ({ page, request }) => {
    test.setTimeout(90_000); // apiLogin may wait out the login throttle
    const admin = adminSession();
    const email = `e2e-earnings-${Date.now()}@example.com`;
    const registered = await request.post(`${API_URL}/auth/register`, {
      data: {
        name: "Khách Thu Nhập",
        email,
        phone: "0912345678",
        password: STRONG_PASSWORD,
        dateOfBirth: "1995-01-01",
      },
    });
    expect(registered.ok()).toBe(true);
    try {
      const client = await apiLogin(request, email, STRONG_PASSWORD);
      // The portal is the lawyer's; a client is sent to their own area.
      const denied = await request.get(`${API_URL}/lawyer/earnings/summary`, {
        headers: { Authorization: `Bearer ${client.token}` },
      });
      expect(denied.status()).toBe(403);
    } finally {
      const { deleteUserByEmail } = await import("./helpers");
      await deleteUserByEmail(request, admin, email);
    }
  });
});
