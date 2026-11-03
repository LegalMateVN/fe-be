import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { API_URL, userSession, useSession } from "./helpers";

// Step 9: when the AI assistant can't answer (status "no_context") it
// suggests lawyers in the practice area it tagged the question with (9a);
// when it answers a question about the platform's lawyers ("lawyer_info")
// it shows a card for each lawyer it named (9b), and a booking it filled in
// opens the lawyer's booking panel pre-filled (9c). The AI's answer stream is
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
  saved: {
    status: string;
    practiceArea?: string | null;
    lawyers?: string[];
    bookingDraft?: Record<string, unknown>;
  },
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

interface PublicService {
  id: number;
  name: string;
  durationMinutes: number;
  price: number;
  allowsCall: boolean;
  allowScheduled: boolean;
}

// The first start time the booking panel offers for a service — the same
// rule as lib/booking-slots.ts (open window, 30-minute grid, no overlap with
// booked time, in the future).
async function firstFreeStart(
  request: APIRequestContext,
  slug: string,
  durationMinutes: number,
): Promise<Date | null> {
  const availability = (await (await request.get(`${API_URL}/lawyers/${slug}/availability`)).json())
    .data as {
    windows: { startAt: string; endAt: string }[];
    busy: { startAt: string; endAt: string }[];
    rules: { slotStepMinutes: number };
  };
  const step = availability.rules.slotStepMinutes * 60_000;
  const duration = durationMinutes * 60_000;
  // A margin so the time is still free when the panel loads.
  const from = Date.now() + 60 * 60_000;
  for (const window of availability.windows) {
    const end = Date.parse(window.endAt);
    for (
      let start = Math.ceil(Math.max(Date.parse(window.startAt), from) / step) * step;
      start + duration <= end;
      start += step
    ) {
      const taken = availability.busy.some(
        (range) => start < Date.parse(range.endAt) && Date.parse(range.startAt) < start + duration,
      );
      if (!taken) return new Date(start);
    }
  }
  return null;
}

test("a booking draft opens the lawyer's booking panel already filled in", async ({
  page,
  request,
}) => {
  const [lawyer] = (
    await (
      await request.get(`${API_URL}/lawyers`, { params: { sort: "rating", page: 1, limit: 1 } })
    ).json()
  ).data as { slug: string; name: string }[];
  test.skip(!lawyer, "needs an approved lawyer");
  const profile = (await (await request.get(`${API_URL}/lawyers/${lawyer.slug}`)).json()).data as {
    services: PublicService[];
  };
  const service = profile.services.find((item) => item.allowScheduled);
  test.skip(!service, "needs a scheduled service");
  const start = await firstFreeStart(request, lawyer.slug, service!.durationMinutes);
  test.skip(!start, "needs a free time");

  const problem = "Hàng xóm xây tường lấn sang đất nhà tôi khoảng 30cm.";
  const answer = `Tôi đã điền sẵn form đặt lịch với LS. ${lawyer.name}.`;
  await useSession(page, userSession());
  await cannedReply(page, answer, {
    status: "lawyer_info",
    lawyers: [],
    bookingDraft: {
      lawyerSlug: lawyer.slug,
      lawyerName: lawyer.name,
      serviceId: service!.id,
      serviceName: service!.name,
      allowsCall: service!.allowsCall,
      durationMinutes: service!.durationMinutes,
      price: service!.price,
      mode: "scheduled",
      startAt: start!.toISOString(),
      problemDescription: problem,
    },
  });
  await ask(page, "Đặt lịch giúp tôi", answer);

  const card = page.getByTestId("booking-draft");
  await expect(card).toContainText(`LS. ${lawyer.name}`);
  await expect(card).toContainText(service!.name);
  await expect(card).toContainText(problem);
  await card.getByRole("link", { name: "Mở form đặt lịch" }).click();
  await page.waitForURL(`**/lawyers/${lawyer.slug}?**`);

  const panel = page.locator("#booking");
  await expect(panel).toContainText("Trợ lý AI đã điền sẵn form");
  await expect(panel.getByRole("radio", { checked: true })).toContainText(service!.name);
  const time = new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(start!);
  await expect(panel.getByRole("button", { name: time, pressed: true })).toBeVisible();
  await expect(panel.getByRole("textbox")).toHaveValue(problem);
  await expect(panel).not.toContainText("không còn trống");
});

test("a pre-filled time that is no longer free is called out", async ({ page, request }) => {
  const [lawyer] = (
    await (
      await request.get(`${API_URL}/lawyers`, { params: { sort: "rating", page: 1, limit: 1 } })
    ).json()
  ).data as { slug: string }[];
  test.skip(!lawyer, "needs an approved lawyer");
  const profile = (await (await request.get(`${API_URL}/lawyers/${lawyer.slug}`)).json()).data as {
    services: PublicService[];
  };
  const service = profile.services.find((item) => item.allowScheduled);
  test.skip(!service, "needs a scheduled service");

  // Off the 30-minute grid, so it can never be offered.
  const params = new URLSearchParams({
    mode: "scheduled",
    service: String(service!.id),
    start: new Date(Date.now() + 26 * 3_600_000 + 17 * 60_000).toISOString(),
    problem: "Lấn đất",
  });
  await useSession(page, userSession());
  await page.goto(`/lawyers/${lawyer.slug}?${params.toString()}#booking`);

  await expect(page.locator("#booking")).toContainText(
    "Giờ trợ lý AI chọn không còn trống, bạn chọn giờ khác nhé.",
  );
});

// The usage guide ("guide" answers) links pages of this site; those open in
// place instead of in a new tab like external links.
test("a link to a page of the site in an answer opens in place", async ({ page }) => {
  await useSession(page, userSession());
  await cannedReply(
    page,
    "1. Mở [Ví của tôi](/wallet), bấm **Nạp tiền**.\n2. Xem thêm [quy định](https://thuvienphapluat.vn).",
    { status: "guide" },
  );
  await page.goto("/assistant");
  const composer = page.getByPlaceholder("Hỏi tôi bất cứ điều gì...");
  await composer.fill("Làm sao nạp tiền vào ví?");
  await composer.press("Enter");

  const external = page.getByRole("link", { name: "quy định" });
  await expect(external).toHaveAttribute("target", "_blank");
  const wallet = page.getByRole("link", { name: "Ví của tôi", exact: true });
  await expect(wallet).not.toHaveAttribute("target", /.+/);
  await wallet.click();
  await page.waitForURL("**/wallet");
  await expect(page.getByRole("heading", { name: "Ví của tôi" })).toBeVisible();
});
