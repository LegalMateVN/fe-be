import { expect, test, type Page } from "@playwright/test";

import { API_URL, userSession, useSession } from "./helpers";

// Step 9: when the AI assistant can't answer (status "no_context") it
// suggests lawyers in the practice area it tagged the question with (9a);
// when it answers a question about the platform's lawyers ("lawyer_info")
// it shows a card for each lawyer it named (9b). The AI's answer stream is
// canned here — a real Gemini answer depends on the corpus and the key —
// while the session and the lawyer list come from the real backend, so the
// cards are compared with GET /lawyers.
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};

const NO_CONTEXT_ANSWER =
  "Tôi không tìm thấy thông tin quy định về vấn đề này trong cơ sở dữ liệu. Bạn có thể tìm kiếm sự hỗ trợ trực tiếp từ các luật sư.";

async function cannedReply(
  page: Page,
  answer: string,
  saved: { status: string; practiceArea?: string | null; lawyers?: string[] },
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
        messageId: `e2e-${saved.status}`,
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

async function ask(page: Page, question: string, answer = NO_CONTEXT_ANSWER) {
  await page.goto("/assistant");
  const composer = page.getByPlaceholder("Hỏi tôi bất cứ điều gì...");
  await composer.fill(question);
  await composer.press("Enter");
  await expect(page.getByText(answer)).toBeVisible();
}

test("a no_context answer suggests the best-rated lawyers of the tagged area", async ({
  page,
  request,
}) => {
  const expected: { slug: string; name: string }[] = (
    await (
      await request.get(`${API_URL}/lawyers`, {
        params: { practiceArea: "dat-dai", sort: "rating", page: 1, limit: 3 },
      })
    ).json()
  ).data;
  test.skip(expected.length === 0, "no approved land-law lawyer to suggest");

  await useSession(page, userSession());
  await cannedReply(page, NO_CONTEXT_ANSWER, {
    status: "no_context",
    practiceArea: "dat-dai",
  });
  await ask(page, "Hàng xóm xây tường lấn sang đất nhà tôi thì làm sao?");

  const suggestions = page.getByTestId("lawyer-suggestions");
  await expect(suggestions).toContainText("Luật sư Đất đai có thể giúp bạn");
  const cards = suggestions.getByRole("listitem").getByRole("link");
  await expect(cards).toHaveCount(expected.length);
  await expect(cards.first()).toContainText(`LS. ${expected[0].name}`);
  await expect(
    suggestions.getByRole("link", { name: "Xem tất cả luật sư Đất đai" }),
  ).toHaveAttribute("href", "/lawyers?area=dat-dai");

  await cards.first().click();
  await page.waitForURL(`**/lawyers/${expected[0].slug}`);
});

test("an untagged no_context answer falls back to the best-rated lawyers overall", async ({
  page,
}) => {
  await useSession(page, userSession());
  await cannedReply(page, NO_CONTEXT_ANSWER, {
    status: "no_context",
    practiceArea: null,
  });
  await ask(page, "Tôi cần hỏi một chuyện pháp lý khá lạ");

  const suggestions = page.getByTestId("lawyer-suggestions");
  await expect(suggestions).toContainText(
    "Luật sư được đánh giá cao có thể giúp bạn",
  );
  await expect(
    suggestions.getByRole("link", { name: "Tìm luật sư" }),
  ).toHaveAttribute("href", "/lawyers");
});

test("a lawyer_info answer shows a card for each named lawyer, in the answer's order", async ({
  page,
  request,
}) => {
  const top: { slug: string; name: string }[] = (
    await (
      await request.get(`${API_URL}/lawyers`, {
        params: { sort: "rating", page: 1, limit: 2 },
      })
    ).json()
  ).data;
  test.skip(top.length < 2, "needs two approved lawyers");
  // The answer names the second-best lawyer first.
  const named = [top[1], top[0]];
  const answer = `Bạn có thể chọn LS. ${named[0].name} hoặc LS. ${named[1].name}.`;

  await useSession(page, userSession());
  await cannedReply(page, answer, {
    status: "lawyer_info",
    lawyers: named.map((lawyer) => lawyer.slug),
  });
  await ask(page, "Luật sư nào được đánh giá cao nhất?", answer);

  const cards = page.getByTestId("answer-lawyers").getByRole("link");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText(`LS. ${named[0].name}`);
  await expect(cards.nth(1)).toContainText(`LS. ${named[1].name}`);
  await expect(page.getByTestId("lawyer-suggestions")).toHaveCount(0);
});
