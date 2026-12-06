import { expect, test, type Page } from "@playwright/test";

import { API_URL, apiLogin, type Session, useSession } from "./helpers";

// The lawyer's AI assistant (staff-ai-assistant.md, step L2): a bubble on
// every portal page opening the chat beside the page, a full page at
// /lawyer/assistant sharing the same conversations, and "Xem chi tiết"
// cards under an answer about the lawyer's own data. The AI's answer is
// canned — what the tools return is covered by the backend's
// assistant-data e2e — while the chat sessions are real.
const DEMO_LAWYER = "bui.quang.huy@demo.legalmate.vn";
const DEMO_PASSWORD = "Demo@123";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};

const ANSWER = "Tháng này bạn nhận 1.800.000đ, tháng trước 1.200.000đ.";
const STAFF_DATA = {
  status: "staff_data",
  links: [{ label: "Thu nhập", href: "/lawyer/earnings" }],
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

test.describe("lawyer AI assistant", () => {
  let lawyer: Session;
  const createdSessions: number[] = [];

  test.beforeAll(async ({ request }) => {
    test.setTimeout(90_000); // apiLogin may wait out the login throttle
    lawyer = await apiLogin(request, DEMO_LAWYER, DEMO_PASSWORD);
  });

  test.beforeEach(async ({ page }) => {
    await useSession(page, lawyer);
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
        headers: { Authorization: `Bearer ${lawyer.token}` },
      });
    }
  });

  test("the bubble answers beside the page and links to where the numbers are", async ({
    page,
  }) => {
    await cannedAnswer(page);
    await page.goto("/lawyer/consultations");

    await page.getByRole("button", { name: "Hỏi Trợ lý AI" }).click();
    const panel = page.getByRole("dialog", { name: "Trợ lý AI pháp luật" });
    // A lawyer is offered questions about their own work, not legal topics.
    await panel
      .getByTestId("suggested-questions")
      .getByRole("button", { name: "Thu nhập tháng này so với tháng trước thế nào?" })
      .click();
    await expect(panel.getByText(ANSWER)).toBeVisible();

    // The card opens the page the numbers came from, and on a wide screen
    // the panel stays open beside it.
    const links = panel.getByTestId("answer-links");
    await expect(links).toContainText("Xem chi tiết");
    await links.getByRole("link", { name: "Thu nhập" }).click();
    await page.waitForURL("**/lawyer/earnings");
    await expect(panel.getByText(ANSWER)).toBeVisible();

    // "Mở rộng" continues the same conversation on the full page, which
    // has neither the bubble nor the messages dock over its composer.
    await panel.getByRole("button", { name: "Mở rộng" }).click();
    await page.waitForURL(/\/lawyer\/assistant\/sessions\/[0-9a-f-]{36}$/);
    await expect(page.getByText(ANSWER)).toBeVisible();
    await expect(page.getByRole("button", { name: "Hỏi Trợ lý AI" })).toHaveCount(0);
    await expect(page.getByTestId("chat-dock-launcher")).toHaveCount(0);
  });

  test("a lawyer is not pointed to other lawyers", async ({ page }) => {
    // The same answers a client gets lawyer cards under.
    const noData = "Chưa tìm thấy quy định phù hợp trong cơ sở dữ liệu.";
    await cannedAnswer(page, noData, {
      status: "no_context",
      practiceArea: "dat-dai",
    });
    await page.goto("/lawyer/assistant");
    const composer = page.getByPlaceholder("Hỏi tôi bất cứ điều gì...");
    await composer.fill("thủ tục tách thửa");
    await composer.press("Enter");
    await expect(page.getByText(noData)).toBeVisible();
    await expect(page.getByTestId("lawyer-suggestions")).toHaveCount(0);
    // The page moves to the new conversation's address, remounting the chat.
    await page.waitForURL(/\/lawyer\/assistant\/sessions\/[0-9a-f-]{36}$/);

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

  test("the answer stops showing as in progress once it is saved, while the title is still coming", async ({
    page,
  }) => {
    // A response that sends the saved answer and the start of the new
    // session's title, then stays open: page.route can only send a whole
    // body, so fetch itself is replaced for this one address.
    await page.addInitScript(
      ({ answer }) => {
        const realFetch = window.fetch.bind(window);
        window.fetch = (input, init) => {
          const url = input instanceof Request ? input.url : String(input);
          if (!/\/chats\/sessions\/\d+\/messages\/stream$/.test(url)) {
            return realFetch(input, init);
          }
          const events = [
            { type: "citations", citations: [] },
            { type: "chunk", text: answer },
            {
              type: "message_saved",
              messageId: "e2e-open-stream",
              status: "staff_data",
              language: "Vietnamese",
            },
            { type: "title_chunk", text: "Lịch tư vấn" },
          ];
          const body = new ReadableStream<Uint8Array>({
            start(controller) {
              const encoder = new TextEncoder();
              for (const event of events) {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
                );
              }
              // Never closed.
            },
          });
          return Promise.resolve(
            new Response(body, {
              status: 200,
              headers: { "content-type": "text/event-stream" },
            }),
          );
        };
      },
      { answer: ANSWER },
    );
    await page.goto("/lawyer/assistant");
    const composer = page.getByPlaceholder("Hỏi tôi bất cứ điều gì...");
    await composer.fill("Tuần này tôi có những lịch tư vấn nào?");
    await composer.press("Enter");

    await expect(page.getByText(ANSWER)).toBeVisible();
    await expect(page.getByText("Lịch tư vấn", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Đang trả lời...")).toHaveCount(0);
    // The next question can be asked straight away, and is answered.
    await composer.fill("Còn tuần sau?");
    await composer.press("Enter");
    await expect(composer).toHaveValue("");
    await expect(page.getByText(ANSWER)).toHaveCount(2);
    await expect(page.getByText("Đang trả lời...")).toHaveCount(0);
  });

  test("the menu opens the full page, and /assistant leads there", async ({
    page,
  }) => {
    await page.goto("/lawyer/earnings");
    await page.getByRole("link", { name: "Trợ lý AI" }).click();
    await page.waitForURL("**/lawyer/assistant");
    await expect(
      page.getByText("Hỏi về lịch hẹn, khách hàng, thu nhập của mình, hoặc hỏi luật."),
    ).toBeVisible();
    await expect(
      page
        .getByTestId("suggested-questions")
        .getByRole("button", { name: "Hôm nay tôi có lịch nào?" }),
    ).toBeVisible();

    // The client's assistant address, e.g. from an old link.
    await page.goto("/assistant");
    await page.waitForURL("**/lawyer/assistant");
  });

  test("the bubble's panel stays open across pages, whether by a link inside it or the menu", async ({
    page,
  }) => {
    await cannedAnswer(page, "Xem ở mục [Lịch rảnh](/lawyer/schedule) nhé.", { status: "guide" });
    await page.goto("/lawyer/consultations");
    await page.getByRole("button", { name: "Hỏi Trợ lý AI" }).click();
    const panel = page.getByRole("dialog", { name: "Trợ lý AI pháp luật" });
    await panel.getByPlaceholder("Hỏi tôi bất cứ điều gì...").fill("mở lịch rảnh ở đâu");
    await panel.getByPlaceholder("Hỏi tôi bất cứ điều gì...").press("Enter");

    // A link in the answer: the page changes beside the panel.
    await panel.getByRole("link", { name: "Lịch rảnh" }).click();
    await page.waitForURL("**/lawyer/schedule");
    await expect(panel).toBeVisible();

    // The menu and the page are outside the panel: it stays too, with the
    // conversation, until its own button closes it.
    await page.getByRole("link", { name: "Thu nhập" }).click();
    await page.waitForURL("**/lawyer/earnings");
    // A press on the page, left of the panel.
    await page.mouse.click(400, 400);
    await expect(panel.getByText("Xem ở mục")).toBeVisible();
    await panel.getByRole("button", { name: "Thu nhỏ" }).click();
    await expect(panel).toHaveCount(0);
  });

  test("opening the messages closes the assistant's panel, and the other way round", async ({
    page,
  }) => {
    await page.goto("/lawyer/earnings");
    const panel = page.getByRole("dialog", { name: "Trợ lý AI pháp luật" });

    await page.getByRole("button", { name: "Hỏi Trợ lý AI" }).click();
    await expect(panel).toBeVisible();
    await page.getByTestId("chat-dock-launcher").click();
    await expect(page.getByTestId("chat-dock")).toBeVisible();
    await expect(panel).toHaveCount(0);

    await page.getByRole("button", { name: "Hỏi Trợ lý AI" }).click();
    await expect(panel).toBeVisible();
    await expect(page.getByTestId("chat-dock")).toHaveCount(0);
  });

  test("on a phone, a link inside an answer closes the full-screen panel", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await cannedAnswer(page, "Xem ở mục [Lịch rảnh](/lawyer/schedule) nhé.", { status: "guide" });
    await page.goto("/lawyer/consultations");
    await page.getByRole("button", { name: "Hỏi Trợ lý AI" }).click();
    const panel = page.getByRole("dialog", { name: "Trợ lý AI pháp luật" });
    await panel.getByPlaceholder("Hỏi tôi bất cứ điều gì...").fill("mở lịch rảnh ở đâu");
    await panel.getByPlaceholder("Hỏi tôi bất cứ điều gì...").press("Enter");
    await panel.getByRole("link", { name: "Lịch rảnh" }).click();
    await page.waitForURL("**/lawyer/schedule");
    await expect(panel).toHaveCount(0);
  });

  test("on a phone, following a card closes the full-screen panel", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await cannedAnswer(page);
    await page.goto("/lawyer/consultations");

    await page.getByRole("button", { name: "Hỏi Trợ lý AI" }).click();
    const panel = page.getByRole("dialog", { name: "Trợ lý AI pháp luật" });
    await panel
      .getByTestId("suggested-questions")
      .getByRole("button", { name: "Có yêu cầu nào đang chờ tôi không?" })
      .click();
    await panel.getByTestId("answer-links").getByRole("link", { name: "Thu nhập" }).click();
    await page.waitForURL("**/lawyer/earnings");
    await expect(panel).toHaveCount(0);
  });
});
