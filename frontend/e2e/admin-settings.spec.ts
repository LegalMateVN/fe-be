import { expect, test } from "@playwright/test";

import { adminSession, API_URL, useSession } from "./helpers";

test.describe("admin platform settings", () => {
  test.beforeEach(async ({ page }) => {
    await useSession(page, adminSession());
  });

  test("rejects an inconsistent price range without saving", async ({ page }) => {
    await page.goto("/admin/settings");
    const maxPrice = page.getByLabel("Giá dịch vụ tối đa");
    const original = await maxPrice.inputValue();

    await maxPrice.fill("1000");
    await page.getByRole("button", { name: "Lưu cài đặt" }).click();
    await expect(
      page.getByText("Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu"),
    ).toBeVisible();

    await page.reload();
    await expect(page.getByLabel("Giá dịch vụ tối đa")).toHaveValue(original);
  });

  test("saves a new platform fee", async ({ page }) => {
    await page.goto("/admin/settings");
    const fee = page.getByLabel("Phí nền tảng");
    const original = await fee.inputValue();

    try {
      await fee.fill("12.5");
      await page.getByRole("button", { name: "Lưu cài đặt" }).click();
      await expect(page.getByText("Đã lưu cài đặt.")).toBeVisible();
      await page.reload();
      await expect(page.getByLabel("Phí nền tảng")).toHaveValue("12.5");
    } finally {
      await page.getByLabel("Phí nền tảng").fill(original);
      await page.getByRole("button", { name: "Lưu cài đặt" }).click();
      await expect(page.getByText("Đã lưu cài đặt.")).toBeVisible();
    }
  });
});

test("admin hides a practice area and it disappears from the public list", async ({
  page,
  request,
}) => {
  await useSession(page, adminSession());
  await page.goto("/admin/practice-areas");
  const row = page.getByRole("row", { name: /Thuế/ });

  const publicSlugs = async () => {
    const response = await request.get(`${API_URL}/practice-areas`);
    return ((await response.json()).data as { slug: string }[]).map((a) => a.slug);
  };

  try {
    await row.getByRole("button", { name: "Ẩn lĩnh vực" }).click();
    await expect(row).toContainText("Đã ẩn");
    expect(await publicSlugs()).not.toContain("thue");
  } finally {
    await row.getByRole("button", { name: "Hiện lĩnh vực" }).click();
    await expect(row).toContainText("Đang hiển thị");
  }
  expect(await publicSlugs()).toContain("thue");
});

test("the admin's account page stays inside the admin area", async ({ page }) => {
  await useSession(page, adminSession());
  await page.goto("/profile");
  await page.waitForURL("**/admin/account");
  await expect(page.getByRole("heading", { name: "Thông tin cá nhân" })).toBeVisible();
  // The admin sidebar, not the public site's header.
  await expect(page.getByRole("link", { name: "Cài đặt nền tảng" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Trợ lý AI" })).toHaveCount(0);
});
