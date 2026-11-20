import { expect, test, type Page } from "@playwright/test";

import { adminSession, API_URL, type Session, useSession } from "./helpers";

// The admin's AI assistant (staff-ai-assistant.md, step A2): the round
// bubble on every admin page opening a small panel beside the page; a
// header button sliding the assistant over the whole content area, the
// page underneath kept as it was; the full page at /admin/assistant for
// links to it — all sharing their conversations — and "Xem chi tiết" cards
// under an answer about the platform. The AI's answer is canned, as in
// lawyer-assistant.spec.ts — what the tools return is covered by the
// backend's admin-assistant-data e2e — while the chat sessions are real.
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};

const CANCEL_INGEST = "Hủy xử lý";

const ANSWER = "Có 2 lệnh rút tiền đang chờ duyệt, cũ nhất đã chờ 3 ngày.";
const STAFF_DATA = {
  status: "staff_data",
  links: [{ label: "Lệnh rút tiền", href: "/admin/withdrawals" }],
};

async function cannedAnswer(
  page: Page,
  answer = ANSWER,
  saved: Record<string, unknown> = STAFF_DATA,
) {
  await page.route("**/chats/sessions/*/messages/stream", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    const events = [
      { type: "citations", citations: [] },
      { type: "chunk", text: answer },
      {
        type: "message_saved",
        messageId: `e2e-${String(saved.status)}`,
        language: "Vietnamese",
        ...saved,
      },
      { type: "end" },
    ];
    await route.fulfill({
      status: 200,
      headers: { ...CORS, "content-type": "text/event-stream" },
      body: events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
    });
  });
}

test.describe("admin AI assistant", () => {
  let admin: Session;
  const createdSessions: number[] = [];

  test.beforeEach(async ({ page }) => {
    admin = adminSession();
    await useSession(page, admin);
    // The conversation the test starts, removed afterwards.
    page.on("response", async (response) => {
      if (
        response.request().method() === "POST" &&
        /\/chats\/sessions$/.test(new URL(response.url()).pathname) &&
        response.ok()
      ) {
        const body = (await response.json()) as { data: { id: number } };
        createdSessions.push(body.data.id);
      }
    });
  });

  test.afterAll(async ({ request }) => {
    for (const id of createdSessions) {
      await request.delete(`${API_URL}/chats/sessions/${id}`, {
        headers: { Authorization: `Bearer ${admin.token}` },
      });
    }
  });

  test("the bubble answers beside the page, and expands over the content area", async ({
    page,
  }) => {
    await cannedAnswer(page);
    await page.goto("/admin/consultations");

    await page.getByRole("button", { name: "Hỏi Trợ lý AI" }).click();
    const panel = page.getByRole("dialog", { name: "Trợ lý AI pháp luật" });
    // An admin is greeted as one and offered questions about the platform.
    await expect(panel.getByText(/Anh\/chị có thể hỏi về số liệu nền tảng/)).toBeVisible();
    await panel
      .getByTestId("suggested-questions")
      .getByRole("button", { name: "Hôm nay tôi cần xử lý những gì?" })
      .click();
    await expect(panel.getByText(ANSWER)).toBeVisible();

    // The card opens the admin page, and on a wide screen the panel stays
    // open beside it.
    const links = panel.getByTestId("answer-links");
    await expect(links).toContainText("Xem chi tiết");
    await links.getByRole("link", { name: "Lệnh rút tiền" }).click();
    await page.waitForURL("**/admin/withdrawals");
    await expect(panel.getByText(ANSWER)).toBeVisible();
    // So does the menu, outside the panel.
    await page.getByRole("link", { name: "Báo cáo, khiếu nại" }).click();
    await page.waitForURL("**/admin/reports");
    await expect(panel.getByText(ANSWER)).toBeVisible();

    // "Mở rộng" continues the same conversation over the content area,
    // without leaving the page; the bubble is out of its way meanwhile.
    await panel.getByRole("button", { name: "Mở rộng" }).click();
    const overlay = page.getByTestId("assistant-overlay");
    await expect(overlay.getByText(ANSWER)).toBeVisible();
    await expect(panel).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Hỏi Trợ lý AI" })).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe("/admin/reports");

    await overlay.getByRole("button", { name: "Đóng, quay lại trang đang xem" }).click();
    await expect(overlay).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Hỏi Trợ lý AI" })).toBeVisible();
  });

  test("the header button slides the assistant over the page, which is kept as it was", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await cannedAnswer(page);
    await page.goto("/admin/consultations");
    // Not a page of the menu.
    await expect(page.getByRole("link", { name: "Trợ lý AI" })).toHaveCount(0);
    // Something of the page's own state, not in the address, to come
    // back to.
    const search = page.getByPlaceholder("Tên, email khách hoặc luật sư, mã phiên");
    await search.fill("client01");

    const headerButton = page.getByRole("button", { name: "Trợ lý AI", exact: true });
    await headerButton.click();
    const overlay = page.getByTestId("assistant-overlay");
    // Over the content area: under the header, right of the menu.
    await expect
      .poll(async () => {
        const box = (await overlay.boundingBox())!;
        return [Math.round(box.x), Math.round(box.y), Math.round(box.x + box.width)];
      })
      .toEqual([288, 56, 1440]);
    await expect(
      overlay.getByText(
        "Hỏi về số liệu nền tảng, việc cần xử lý, tra phiên tư vấn hay tài khoản, hoặc hỏi luật.",
      ),
    ).toBeVisible();
    for (const question of [
      "Hôm nay tôi cần xử lý những gì?",
      "Doanh thu nền tảng tháng này so với tháng trước thế nào?",
      "Luật sư nào thu nhập cao nhất 30 ngày qua?",
      "Lĩnh vực nào đang thiếu luật sư?",
    ]) {
      await expect(
        overlay.getByTestId("suggested-questions").getByRole("button", { name: question }),
      ).toBeVisible();
    }

    // The header button and Ctrl+J close it again: the page is where it was.
    await headerButton.click();
    await expect(overlay).toHaveCount(0);
    await expect(search).toHaveValue("client01");
    await page.keyboard.press("Control+j");
    await expect(overlay).toBeVisible();

    // Following a card goes to that page, out of the overlay.
    await overlay
      .getByTestId("suggested-questions")
      .getByRole("button", { name: "Hôm nay tôi cần xử lý những gì?" })
      .click();
    await overlay
      .getByTestId("answer-links")
      .getByRole("link", { name: "Lệnh rút tiền" })
      .click();
    await page.waitForURL("**/admin/withdrawals");
    await expect(overlay).toHaveCount(0);
  });

  test("any way to another page closes the assistant over the content area", async ({
    page,
  }) => {
    // The usage guide's answers link pages inline, in the text itself.
    const guide = "Mở mục [Người dùng](/admin/users) rồi bấm **Khóa** ở dòng tài khoản đó.";
    await cannedAnswer(page, guide, { status: "guide" });
    await page.goto("/admin/dashboard");
    const headerButton = page.getByRole("button", { name: "Trợ lý AI", exact: true });
    const overlay = page.getByTestId("assistant-overlay");

    await headerButton.click();
    await overlay.getByPlaceholder("Hỏi tôi bất cứ điều gì...").fill("khoá tài khoản thế nào");
    await overlay.getByPlaceholder("Hỏi tôi bất cứ điều gì...").press("Enter");
    // Opened in a new tab, the page stays and so does the assistant.
    const inline = overlay.getByRole("link", { name: "Người dùng" });
    await inline.click({ modifiers: ["ControlOrMeta"] });
    await expect(overlay).toBeVisible();
    // Followed here, the page opens and the assistant gets out of its way.
    await inline.click();
    await page.waitForURL("**/admin/users");
    await expect(overlay).toHaveCount(0);

    // The menu, too.
    await headerButton.click();
    await expect(overlay).toBeVisible();
    await page.getByRole("link", { name: "Tài chính" }).click();
    await page.waitForURL("**/admin/finance");
    await expect(overlay).toHaveCount(0);

    // And a link to the same page with other filters, which leaves the
    // path as it was.
    await page.goto("/admin/consultations");
    await page.unroute("**/chats/sessions/*/messages/stream");
    await cannedAnswer(page, "Có 1 phiên quá giờ.", {
      status: "staff_data",
      links: [{ label: "Phiên quá giờ", href: "/admin/consultations?tab=overdue" }],
    });
    await headerButton.click();
    await overlay.getByPlaceholder("Hỏi tôi bất cứ điều gì...").fill("phiên quá giờ");
    await overlay.getByPlaceholder("Hỏi tôi bất cứ điều gì...").press("Enter");
    await overlay.getByTestId("answer-links").getByRole("link", { name: "Phiên quá giờ" }).click();
    await page.waitForURL(/tab=overdue/);
    await expect(overlay).toHaveCount(0);
  });

  test("on a phone, a link inside an answer closes the bubble's panel", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await cannedAnswer(page, "Mở mục [Người dùng](/admin/users) rồi bấm **Khóa**.", {
      status: "guide",
    });
    await page.goto("/admin/dashboard");
    await page.getByRole("button", { name: "Hỏi Trợ lý AI" }).click();
    const panel = page.getByRole("dialog", { name: "Trợ lý AI pháp luật" });
    await panel.getByPlaceholder("Hỏi tôi bất cứ điều gì...").fill("khoá tài khoản thế nào");
    await panel.getByPlaceholder("Hỏi tôi bất cứ điều gì...").press("Enter");
    await panel.getByRole("link", { name: "Người dùng" }).click();
    await page.waitForURL("**/admin/users");
    await expect(panel).toHaveCount(0);
  });

  test("an admin is not pointed to lawyers' public pages", async ({ page }) => {
    // The same answers a client gets lawyer cards under.
    const noData = "Chưa tìm thấy quy định phù hợp trong cơ sở dữ liệu.";
    await cannedAnswer(page, noData, {
      status: "no_context",
      practiceArea: "dat-dai",
    });
    await page.goto("/admin/assistant");
    const composer = page.getByPlaceholder("Hỏi tôi bất cứ điều gì...");
    await composer.fill("thủ tục tách thửa");
    await composer.press("Enter");
    await expect(page.getByText(noData)).toBeVisible();
    await expect(page.getByTestId("lawyer-suggestions")).toHaveCount(0);
    // The page moves to the new conversation's address, remounting the chat.
    await page.waitForURL(/\/admin\/assistant\/sessions\/[0-9a-f-]{36}$/);

    await page.unroute("**/chats/sessions/*/messages/stream");
    const named = "Luật sư Bùi Quang Huy nhận tư vấn đất đai.";
    await cannedAnswer(page, named, {
      status: "lawyer_info",
      lawyers: ["any-slug"],
    });
    await composer.fill("luật sư đất đai nào giỏi");
    await composer.press("Enter");
    await expect(page.getByText(named)).toBeVisible();
    await expect(page.getByTestId("answer-lawyers")).toHaveCount(0);
  });

  test("/assistant leads to the full page, which has no other way in over it", async ({
    page,
  }) => {
    // The client's assistant address, e.g. from an old link.
    await page.goto("/assistant");
    await page.waitForURL("**/admin/assistant");
    await expect(
      page.getByTestId("suggested-questions").getByRole("button", {
        name: "Hôm nay tôi cần xử lý những gì?",
      }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Hỏi Trợ lý AI" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Trợ lý AI", exact: true })).toHaveCount(0);
  });

  test("on a phone, following a card closes the full-screen panel", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await cannedAnswer(page);
    await page.goto("/admin/dashboard");

    await page.getByRole("button", { name: "Hỏi Trợ lý AI" }).click();
    const panel = page.getByRole("dialog", { name: "Trợ lý AI pháp luật" });
    await panel
      .getByTestId("suggested-questions")
      .getByRole("button", { name: "Lĩnh vực nào đang thiếu luật sư?" })
      .click();
    await panel
      .getByTestId("answer-links")
      .getByRole("link", { name: "Lệnh rút tiền" })
      .click();
    await page.waitForURL("**/admin/withdrawals");
    await expect(panel).toHaveCount(0);
  });

  test("a document's ingest progress stacks above the bubble", async ({ page }) => {
    // The first listed document, shown as still being ingested: the page
    // then tracks it in the corner widget (documents/page.tsx self-heal).
    let trackedId: number | null = null;
    const api = new URL(API_URL).origin;
    const isApi = (path: RegExp) => (url: URL) =>
      url.origin === api && path.test(url.pathname);
    await page.route(isApi(/^\/documents$/), async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as {
        data: { id: number; ingestionStatus: string }[];
      };
      const [first] = body.data;
      if (first && trackedId === null) trackedId = first.id;
      for (const doc of body.data) {
        if (doc.id === trackedId) doc.ingestionStatus = "processing";
      }
      await route.fulfill({ response, json: body });
    });
    await page.route(isApi(/^\/documents\/\d+$/), async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as {
        data: { ingestionStatus: string };
      };
      body.data.ingestionStatus = "processing";
      await route.fulfill({ response, json: body });
    });

    await page.goto("/admin/documents");
    // The card's cancel button: only a document still being ingested has one.
    const progress = page.getByRole("button", { name: CANCEL_INGEST });
    await expect(progress).toBeVisible();
    const card = await progress.evaluate((node) => {
      const box = node.closest(".fixed")!.getBoundingClientRect();
      return { bottom: box.bottom };
    });
    const bubble = (await page.getByRole("button", { name: "Hỏi Trợ lý AI" }).boundingBox())!;
    expect(card.bottom).toBeLessThanOrEqual(bubble.y);

    // The assistant over the content area hides it, composer included.
    await page.getByRole("button", { name: "Trợ lý AI", exact: true }).click();
    await expect(progress).toHaveCount(0);
  });
});
