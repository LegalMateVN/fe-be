import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

import {
  accountantSession,
  adminSession,
  API_URL,
  createApprovedLawyer,
  creditWallet,
  deleteUserByEmail,
  STRONG_PASSWORD,
  uniqueSuffix,
  useSession,
  userSession,
} from "./helpers";

// The admin finance screen and the forced delete (phase2-data-model.md §6,
// §7). The forced delete needs an account that still holds money, so this
// registers one of its own instead of using the shared user.
const vnd = (amount: number) => new Intl.NumberFormat("vi-VN").format(amount);

test.describe("admin finance", () => {
  test("shows where the money is and says whether the books agree", async ({
    page,
  }) => {
    await useSession(page, adminSession());
    await page.goto("/admin/finance");

    for (const testId of [
      "finance-owner-balance",
      "finance-escrow",
      "finance-revenue",
      "finance-pending-withdrawals",
    ]) {
      await expect(page.getByTestId(testId)).toContainText("₫");
    }
    // The §6 invariant is reported either way, never hidden.
    await expect(page.getByTestId("finance-balance-check")).toBeVisible();

    // The consultations ESCROW is holding, with the overdue ones on top.
    const held = page.getByTestId("finance-held");
    await expect(held).toBeVisible();
    await expect(held.getByRole("row")).not.toHaveCount(0);

    // The ledger lists real rows and the type filter narrows them.
    const ledger = page.getByTestId("finance-ledger");
    await expect(ledger.getByRole("row")).not.toHaveCount(0);
    await page.getByRole("combobox").click();
    await page
      .getByRole("option", { name: "Điều chỉnh bởi quản trị viên" })
      .click();
    const rows = page.getByTestId("finance-ledger").getByRole("row");
    await expect(rows).not.toHaveCount(0);
    await expect(rows.nth(1)).toContainText("Điều chỉnh bởi quản trị viên");
  });

  test("deletes an account that still holds money and records the refund", async ({
    browser,
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const email = `e2e-force-${uniqueSuffix()}@example.com`;
    await registerUser(request, email);

    try {
      const accountantPage = await (await browser.newContext()).newPage();
      await useSession(accountantPage, accountantSession());
      await creditFromFinancePage(accountantPage, email, 250_000);
      await accountantPage.context().close();

      // A plain delete is refused, and the dialog says why.
      await useSession(page, adminSession());
      await page.goto("/admin/users");
      await page.getByPlaceholder("Tìm theo tên, email hoặc SĐT...").fill(email);
      const row = page.getByTestId(`user-row-${email}`);
      await row.getByRole("button", { name: "Xoá tài khoản" }).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Xoá tài khoản" })
        .click();
      const blocked = page.getByRole("dialog");
      await expect(blocked).toContainText("Chưa thể xoá tài khoản này");
      await expect(blocked).toContainText("Ví vẫn còn tiền");
      await expect(blocked).toContainText(vnd(250_000));

      // Forcing it writes the balance out and deletes the account.
      await blocked
        .getByLabel("Đã hoàn tiền cho người dùng bằng cách nào?")
        .fill("Chuyển khoản tay 250.000đ ngày 26/10");
      await blocked
        .getByRole("button", { name: "Xoá và ghi hoàn số dư" })
        .click();
      await expect(blocked).toBeHidden();
      await expect(page.getByTestId("users-notice")).toContainText(
        vnd(250_000),
      );

      // It shows up in the deleted list as already written out.
      // Status is the first of the page's two filters (status, role).
      await page.getByRole("combobox").first().click();
      await page.getByRole("option", { name: "Đã xoá" }).click();
      await expect(
        page.getByTestId(`user-row-${email}`),
      ).toContainText("Đã hoàn số dư");

      // And the ledger carries the reason the admin typed.
      await page.goto("/admin/finance");
      await expect(page.getByTestId("finance-ledger")).toContainText(
        "Chuyển khoản tay 250.000đ ngày 26/10",
      );
    } finally {
      await deleteUserByEmail(request, adminSession(), email);
    }
  });

  // Deleting the lawyer rather than the client keeps this to one login
  // (the lawyer's): POST /auth/login allows 5 a minute for the whole run,
  // so the shared user stands in as the client.
  test("deletes an account with an open consultation, cancelling and refunding it", async ({
    browser,
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    const suffix = uniqueSuffix();
    const lawyerEmail = `e2e-force-lawyer-${suffix}@example.com`;
    const admin = adminSession();
    const client = userSession();
    const adminHeaders = { Authorization: `Bearer ${admin.token}` };

    // 09:00-12:00 two days out, so 10:00 is bookable.
    const day = new Date();
    day.setDate(day.getDate() + 2);
    const at = (hours: number) =>
      new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours);

    const balanceOf = async () => {
      const wallet = await request.get(
        `${API_URL}/admin/wallets/users/${client.user.id}`,
        { headers: adminHeaders },
      );
      expect(wallet.ok()).toBe(true);
      return (await wallet.json()).data.balance as number;
    };
    const adjust = (amount: number) =>
      creditWallet(
        request,
        client.user.id,
        amount,
        "Nạp tiền thử nghiệm xoá cưỡng bức",
      );

    const before = await balanceOf();
    try {
      const lawyer = await createApprovedLawyer(request, admin, {
        name: `Luật sư Xoá Cưỡng Bức ${suffix}`,
        email: lawyerEmail,
        province: `Tỉnh E2E ${suffix}`,
        practiceAreaSlugs: ["dan-su"],
      });
      const lawyerHeaders = {
        Authorization: `Bearer ${lawyer.session.token}`,
      };
      const areas: { id: number; slug: string }[] = (
        await (await request.get(`${API_URL}/practice-areas`)).json()
      ).data;
      const service = await request.post(`${API_URL}/lawyers/me/services`, {
        headers: lawyerHeaders,
        data: {
          practiceAreaId: areas.find((area) => area.slug === "dan-su")!.id,
          name: "Tư vấn hợp đồng",
          allowsCall: false,
          durationMinutes: 60,
          price: PRICE,
        },
      });
      expect(service.ok()).toBe(true);
      // The endpoint answers with the lawyer's whole service list.
      const services: { id: number; name: string }[] = (await service.json())
        .data.services;
      const serviceId = services.find(
        (row) => row.name === "Tư vấn hợp đồng",
      )!.id;
      const window = await request.post(
        `${API_URL}/lawyers/me/availabilities`,
        {
          headers: lawyerHeaders,
          data: {
            windows: [
              { startAt: at(9).toISOString(), endAt: at(12).toISOString() },
            ],
          },
        },
      );
      expect(window.ok()).toBe(true);

      expect((await adjust(PRICE)).ok()).toBe(true);
      const booked = await request.post(`${API_URL}/consultations`, {
        headers: { Authorization: `Bearer ${client.token}` },
        data: {
          serviceId,
          startAt: at(10).toISOString(),
          problemDescription:
            "Chủ nhà muốn lấy lại nhà trước hạn, tôi cần tư vấn.",
        },
      });
      if (!booked.ok()) {
        throw new Error(`book: HTTP ${booked.status()} ${await booked.text()}`);
      }
      expect(await balanceOf()).toBe(before);

      // The lawyer's wallet is empty, so the consultation is the only
      // thing in the way of deleting them.
      await useSession(page, admin);
      await page.goto("/admin/users");
      await page
        .getByPlaceholder("Tìm theo tên, email hoặc SĐT...")
        .fill(lawyerEmail);
      const row = page.getByTestId(`user-row-${lawyerEmail}`);
      await row.getByRole("button", { name: "Xoá tài khoản" }).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Xoá tài khoản" })
        .click();
      const blocked = page.getByRole("dialog");
      await expect(blocked).toContainText("Chưa thể xoá tài khoản này");
      await expect(blocked).toContainText("phiên tư vấn chưa kết thúc");
      // The warning, and a forced delete is on offer anyway.
      await expect(blocked).toContainText(
        "Các phiên tư vấn chưa kết thúc sẽ bị huỷ",
      );

      await blocked
        .getByLabel("Đã hoàn tiền cho người dùng bằng cách nào?")
        .fill("Ví trống, chỉ huỷ phiên tư vấn");
      await blocked
        .getByRole("button", { name: "Xoá và ghi hoàn số dư" })
        .click();
      await expect(blocked).toBeHidden();
      // The notice counts what was cancelled, not just the money.
      await expect(page.getByTestId("users-notice")).toContainText(
        "huỷ và hoàn tiền 1 phiên tư vấn",
      );

      // The client got their money back, and keeps the record of it.
      expect(await balanceOf()).toBe(before + PRICE);
      const mine = await request.get(`${API_URL}/consultations?tab=past`, {
        headers: { Authorization: `Bearer ${client.token}` },
      });
      expect(mine.ok()).toBe(true);
      const past: { slug: string; status: string; cancelledBy: string }[] = (
        await mine.json()
      ).data;
      expect(past[0]).toMatchObject({ status: "cancelled", cancelledBy: "admin" });

      // Told it was LegalMateVN, not the lawyer, who cancelled it.
      const clientContext = await browser.newContext();
      const clientPage = await clientContext.newPage();
      await useSession(clientPage, client);
      await clientPage.goto(`/consultations/${past[0].slug}`);
      await expect(clientPage.getByTestId("consultation-notice")).toContainText(
        "LegalMateVN đã huỷ lịch hẹn này.",
      );
      await expect(clientPage.getByTestId("consultation-notice")).toContainText(
        "Phiên bị huỷ vì tài khoản đã bị xoá",
      );
      await clientContext.close();
    } finally {
      await adjust(-(((await balanceOf()) - before) || 0));
      await deleteUserByEmail(request, admin, lawyerEmail);
    }
  });
});

const PRICE = 350_000;

async function registerUser(request: APIRequestContext, email: string) {
  const response = await request.post(`${API_URL}/auth/register`, {
    data: {
      acceptTerms: true,
      name: "Người Dùng Xoá Cưỡng Bức",
      email,
      phone: "0912345678",
      password: STRONG_PASSWORD,
      dateOfBirth: "1995-01-01",
    },
  });
  if (!response.ok()) {
    throw new Error(`register: HTTP ${response.status()}`);
  }
}

// The way the accountant credits a wallet: "Điều chỉnh ví" on the finance
// page, the account found by its email (the accountant has no user list).
async function creditFromFinancePage(
  page: Page,
  email: string,
  amount: number,
) {
  await page.goto("/admin/finance");
  await page.getByRole("button", { name: "Điều chỉnh ví" }).click();
  const picker = page.getByRole("dialog");
  await picker.getByLabel("Tên hoặc email").fill(email);
  await picker
    .getByTestId("wallet-owner-results")
    .getByRole("button", { name: email })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(email);
  await dialog.getByLabel("Số tiền (VND)").fill(String(amount));
  await dialog
    .getByLabel("Lý do (người dùng sẽ thấy)")
    .fill("Nạp tiền thử nghiệm cho e2e tài chính");
  await dialog.getByRole("button", { name: "Xác nhận" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("finance-notice")).toContainText(email);
}
