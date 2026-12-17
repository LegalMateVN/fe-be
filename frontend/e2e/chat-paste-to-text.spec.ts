import { expect, test, type Locator, type Page } from "@playwright/test";

import { userSession, useSession } from "./helpers";

// A long paste into the AI chat composer becomes "Văn bản đã dán.txt"; its
// chip has a "Chuyển thành văn bản" button that puts the text back into the
// composer, cut to the composer's 2000-word cap (with an undo). The upload
// is canned: reading the file is the AI service's job, not this feature's.
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};

async function cannedUpload(page: Page) {
  await page.route("**/chats/attachments", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    await route.fulfill({
      status: 201,
      headers: { ...CORS, "content-type": "application/json" },
      body: JSON.stringify({
        data: {
          objectKey: `chat-attachments/staging/e2e/${Date.now()}.txt`,
          fileName: "Văn bản đã dán.txt",
          mimeType: "text/plain",
          size: 1,
          extractedText: "",
          isImage: false,
          error: null,
        },
      }),
    });
  });
}

function words(count: number, from = 1): string {
  return Array.from({ length: count }, (_, i) => `từ${from + i}`).join(" ");
}

async function paste(composer: Locator, text: string) {
  await composer.evaluate((element, pasted) => {
    const data = new DataTransfer();
    data.setData("text/plain", pasted);
    element.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, text);
}

test.describe("AI chat: pasted text back to text", () => {
  test.beforeEach(async ({ page }) => {
    await useSession(page, userSession());
    await cannedUpload(page);
    await page.goto("/assistant");
  });

  test("a long paste becomes a file, and the button puts it back", async ({
    page,
  }) => {
    const composer = page.getByPlaceholder("Hỏi tôi bất cứ điều gì...");
    const text = words(600);
    await paste(composer, text);

    await expect(page.getByText("Văn bản đã dán.txt")).toBeVisible();
    await expect(composer).toHaveValue("");

    await page.getByRole("button", { name: "Chuyển thành văn bản" }).click();

    await expect(composer).toHaveValue(text);
    await expect(page.getByText("Văn bản đã dán.txt")).toHaveCount(0);
    await expect(page.getByText("600/2000")).toBeVisible();
    await expect(page.getByText(/Đã bỏ .* từ cuối/)).toHaveCount(0);
  });

  test("a paste over the cap is cut to 2000 words, and the cut can be undone", async ({
    page,
  }) => {
    const composer = page.getByPlaceholder("Hỏi tôi bất cứ điều gì...");
    await composer.fill("Câu hỏi:");
    await paste(composer, words(2500));
    await expect(page.getByText("Văn bản đã dán.txt")).toBeVisible();

    await page.getByRole("button", { name: "Chuyển thành văn bản" }).click();

    // The typed words stay; the paste keeps the 1998 words that fit.
    await expect(composer).toHaveValue(`Câu hỏi:\n${words(1998)}`);
    await expect(page.getByText("2000/2000")).toBeVisible();
    await expect(
      page.getByText("Đã bỏ 502 từ cuối để vừa giới hạn 2000 từ."),
    ).toBeVisible();

    await page.getByRole("button", { name: "Hoàn tác" }).click();

    await expect(composer).toHaveValue("Câu hỏi:");
    await expect(page.getByText("Văn bản đã dán.txt")).toBeVisible();
    await expect(page.getByText(/Đã bỏ .* từ cuối/)).toHaveCount(0);
  });

  test("an attached .txt file has no convert button", async ({ page }) => {
    await page.locator('input[type="file"][accept=".pdf,.doc,.docx,.txt"]')
      .setInputFiles({
        name: "hop-dong.txt",
        mimeType: "text/plain",
        buffer: Buffer.from(words(700)),
      });

    await expect(page.getByText("hop-dong.txt")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Chuyển thành văn bản" }),
    ).toHaveCount(0);
  });
});
