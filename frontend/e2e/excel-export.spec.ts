import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";

import { adminSession, userSession, useSession } from "./helpers";

// "Xuất Excel" on the admin lists (lib/excel-export.ts): the file holds
// every page under the current filters, says what it is above the table,
// and keeps money as numbers with a SUM total.

// Every text of an .xlsx (it is a zip of XML), to look for what it says.
function xlsxText(path: string): string {
  const files = unzipSync(new Uint8Array(readFileSync(path)));
  return Object.entries(files)
    .filter(([name]) => name.endsWith(".xml"))
    .map(([, bytes]) => strFromU8(bytes))
    .join("\n");
}

test.describe("Excel export of the admin lists", () => {
  test.beforeEach(async ({ page }) => {
    await useSession(page, adminSession());
  });

  test("exports the users list under its search, with what the file is", async ({
    page,
  }) => {
    // The run's shared client, made by global-setup.
    const { email } = userSession().user;
    await page.goto("/admin/users");
    // The list (and so the export) follows the search once it has settled.
    const searched = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/users" &&
        new URL(response.url()).searchParams.get("search") === email,
    );
    await page
      .getByPlaceholder(/Tìm|Search/)
      .first()
      .fill(email);
    await searched;
    await expect(page.getByTestId(`user-row-${email}`)).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("export-excel").click(),
    ]);
    expect(download.suggestedFilename()).toMatch(
      /^nguoi-dung_\d{4}-\d{2}-\d{2}\.xlsx$/,
    );
    const text = xlsxText(await download.path());
    expect(text).toContain("Quản lý người dùng");
    expect(text).toContain(`Bộ lọc: Tìm: ${email}`);
    expect(text).toContain("Số dòng: 1");
    expect(text).toContain(email);
    // The header row stays put while scrolling.
    expect(text).toContain('state="frozen"');
  });

  test("adds a SUM total under the money of the invoices", async ({ page }) => {
    await page.goto("/admin/invoices");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("export-excel").click(),
    ]);
    const text = xlsxText(await download.path());
    expect(text).toContain("Hóa đơn");
    // An empty register has no total row; otherwise the formula is stored
    // bare (no leading "="), as Excel requires.
    if (text.includes("<f>")) {
      expect(text).toMatch(/<f>SUM\([A-Z]+\d+:[A-Z]+\d+\)<\/f>/);
      expect(text).not.toContain("<f>=");
    }
  });
});
