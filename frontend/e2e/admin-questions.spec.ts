import { expect, test } from "@playwright/test";

import { removeAiChat, seedAiChat, type AiChatMessage } from "./db";
import { adminSession, API_URL, useSession } from "./helpers";

// The admin's popular-question screen (README, Admin features). The
// questions are written straight into the chat collection, because
// asking the assistant for real needs the AI service running — and the
// screen only ever reads what is stored.
//
// Session ids are the spec's own, far above anything a real chat would
// reach, so the rows can be removed again without touching the local
// stack's history. Totals on the screen include that history, so this
// looks for its own questions rather than counting — and puts its phrase
// in enough conversations to make the top-20 phrase table whatever that
// history holds.
test.describe.serial("the admin reads what people ask the assistant", () => {
  const sessionIds = [990_101, 990_102, 990_103, 990_104];
  // The conversations the phrase is said in: two, or more when the stack's
  // own last 30 days already fill the table with phrases said more often.
  const phraseSessionIds: number[] = [];
  const question = "Giấy phép xây dựng nhà cấp bốn xin ở đâu";
  const unanswerable = "Nhà xây trước năm 1990 có phải xin giấy phép không";

  const minutesAgo = (minutes: number) =>
    new Date(Date.now() - minutes * 60_000);

  test.beforeAll(async ({ request }) => {
    // The screen opens on the last 30 days.
    const stats = await request.get(`${API_URL}/question-stats`, {
      params: { days: 30 },
      headers: { Authorization: `Bearer ${adminSession().token}` },
    });
    expect(stats.ok()).toBe(true);
    const phrases: { phrase: string; count: number }[] = (await stats.json())
      .data.phrases;
    const needed =
      phrases.length < 20 ? 2 : Math.max(2, phrases[phrases.length - 1].count + 1);
    phraseSessionIds.push(sessionIds[0], sessionIds[1]);
    for (let i = 2; i < needed; i++) phraseSessionIds.push(990_200 + i);

    const messages: AiChatMessage[] = [];
    // The same phrase in at least two conversations, so it reaches the
    // phrase table (one conversation is not a common phrase).
    for (const [index, sessionId] of phraseSessionIds.entries()) {
      messages.push(
        {
          sessionId,
          role: "user",
          content: question,
          createdAt: minutesAgo(30 + 2 * index),
        },
        {
          sessionId,
          role: "assistant",
          content: "Trả lời mẫu",
          status: "answered",
          practiceArea: "dat-dai",
          createdAt: minutesAgo(29 + 2 * index),
        },
      );
    }
    messages.push(
      {
        sessionId: sessionIds[2],
        role: "user",
        content: unanswerable,
        createdAt: minutesAgo(20),
      },
      {
        sessionId: sessionIds[2],
        role: "assistant",
        content: "Không tìm thấy",
        status: "no_context",
        practiceArea: "dat-dai",
        createdAt: minutesAgo(19),
      },
      // Older than the 7-day range the spec switches to.
      {
        sessionId: sessionIds[3],
        role: "user",
        content: "Câu hỏi của tháng trước về di chúc",
        createdAt: minutesAgo(60 * 24 * 40),
      },
      {
        sessionId: sessionIds[3],
        role: "assistant",
        content: "Trả lời mẫu",
        status: "answered",
        practiceArea: "thua-ke",
        createdAt: minutesAgo(60 * 24 * 40 - 1),
      },
    );
    await seedAiChat(messages);
  });

  test.afterAll(async () => {
    await removeAiChat([...new Set([...sessionIds, ...phraseSessionIds])]);
  });

  test("the screen shows what was asked and what went unanswered", async ({
    page,
  }) => {
    await useSession(page, adminSession());
    await page.goto("/admin/questions");
    await expect(page.getByTestId("questions-stats")).toBeVisible();

    // The phrase said in two conversations, as one phrase and not as the
    // windows of it.
    await expect(page.getByTestId("questions-phrases")).toContainText(
      "giấy phép xây dựng nhà cấp bốn",
    );
    // The question the documents could not answer, with its area.
    const unanswered = page.getByTestId("questions-unanswered");
    await expect(unanswered).toContainText(unanswerable);
    await expect(unanswered).toContainText("Đất đai");
    await expect(unanswered).toContainText("Không có trong tài liệu");
    // Practice areas and answer statuses are counted from the same rows.
    await expect(page.getByTestId("questions-areas")).toContainText("Đất đai");
    await expect(page.getByTestId("questions-statuses")).toContainText(
      "Trả lời từ tài liệu",
    );
  });

  test("the range buttons change what is counted", async ({ page }) => {
    await useSession(page, adminSession());
    await page.goto("/admin/questions");
    await expect(page.getByTestId("questions-stats")).toBeVisible();

    const total = page.getByTestId("questions-total");
    const lastMonth = await total.innerText();

    await page.getByTestId("questions-range-7").click();
    // A narrower range can only hold fewer questions, and the one from
    // 40 days ago is now outside it.
    await expect(total).not.toHaveText(lastMonth);
    await expect(page.getByTestId("questions-phrases")).toContainText(
      "giấy phép xây dựng nhà cấp bốn",
    );
  });

  test("a client cannot open it", async ({ page }) => {
    await page.goto("/admin/questions");
    // The admin portal has its own sign-in, and nobody signed in here.
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});
