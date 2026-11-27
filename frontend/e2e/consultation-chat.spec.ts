import { expect, test, type Page } from "@playwright/test";

import {
  confirmConsultationStartingIn,
  endConsultationSecondsAgo,
  runOutConsultation,
  startConsultationNow,
} from "./db";
import {
  adminSession,
  API_URL,
  apiLogin,
  createApprovedLawyer,
  deleteUserByEmail,
  STRONG_PASSWORD,
  uniqueSuffix,
  useSession,
  type ApprovedLawyer,
  type Session,
} from "./helpers";

// How long a message may take to show up on the other side without a
// reload. With Agora off the realtime store polls /realtime/chat-sync
// every 15 seconds, which is the path this gives time for — it is what
// makes chat work with no Agora account at all.
const SYNC_TIMEOUT_MS = 30_000;

// A real PNG signature, which is what the backend checks (§3.2).
const PNG = Buffer.from("89504e470d0a1a0a0000000d", "hex");

// Step 6 of phase2-data-model.md through the UI: the two sides of a
// consultation in progress talk to each other, the thread shows up in
// both inboxes, and the composer closes once the consultation is over.
// The hint pipeline itself is covered by the backend
// (message-notify.service.spec.ts, consultation-chat.e2e-spec.ts).
test.describe.serial("chatting inside a consultation", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-chat-lawyer-${suffix}@example.com`;
  const lawyerName = `Luật sư Nhắn Tin ${suffix}`;
  const clientEmail = `e2e-chat-client-${suffix}@example.com`;
  const clientName = `Khách Nhắn Tin ${suffix}`;

  const day = new Date();
  day.setDate(day.getDate() + 2);
  const at = (hours: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, 0);

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let lawyerPage: Page;
  let clientPage: Page;
  let slug = "";

  // The consultation page no longer carries the chat; it points at the
  // thread, which is where the room lives now.
  async function openThread(page: Page, portal: "client" | "lawyer") {
    const base = portal === "lawyer" ? "/lawyer/consultations" : "/consultations";
    await page.goto(`${base}/${slug}`);
    await page.getByTestId("open-chat").click();
    await expect(page.getByTestId("chat-panel")).toBeVisible();
  }

  test.beforeAll(async ({ browser, request }) => {
    // Two logins on top of the run's others may wait out the login limit.
    test.setTimeout(180_000);
    admin = adminSession();
    lawyer = await createApprovedLawyer(request, admin, {
      name: lawyerName,
      email: lawyerEmail,
      province: `Tỉnh E2E ${suffix}`,
      practiceAreaSlugs: ["dan-su"],
    });
    const lawyerHeaders = { Authorization: `Bearer ${lawyer.session.token}` };
    const areas: { id: number; slug: string }[] = (
      await (await request.get(`${API_URL}/practice-areas`)).json()
    ).data;
    const service = await request.post(`${API_URL}/lawyers/me/services`, {
      headers: lawyerHeaders,
      data: {
        practiceAreaId: areas.find((area) => area.slug === "dan-su")!.id,
        name: "Tư vấn hợp đồng dân sự",
        allowsCall: false,
        durationMinutes: 60,
        price: 400_000,
      },
    });
    expect(service.ok()).toBe(true);
    const serviceId: number = (await service.json()).data.services[0].id;
    const window = await request.post(`${API_URL}/lawyers/me/availabilities`, {
      headers: lawyerHeaders,
      data: {
        windows: [{ startAt: at(8).toISOString(), endAt: at(12).toISOString() }],
      },
    });
    expect(window.ok()).toBe(true);

    const registered = await request.post(`${API_URL}/auth/register`, {
      data: {
        acceptTerms: true,
        name: clientName,
        email: clientEmail,
        phone: "0912345678",
        password: STRONG_PASSWORD,
        dateOfBirth: "1995-05-05",
      },
    });
    expect(registered.ok()).toBe(true);
    client = await apiLogin(request, clientEmail, STRONG_PASSWORD);
    const credited = await request.post(
      `${API_URL}/admin/wallets/users/${client.user.id}/adjustments`,
      {
        headers: { Authorization: `Bearer ${admin.token}` },
        data: { amount: 1_000_000, note: "Nạp tiền thử nghiệm" },
      },
    );
    expect(credited.ok()).toBe(true);

    const booked = await request.post(`${API_URL}/consultations`, {
      headers: { Authorization: `Bearer ${client.token}` },
      data: {
        serviceId,
        startAt: at(8).toISOString(),
        problemDescription: "Tôi cần tư vấn về hợp đồng thuê nhà.",
      },
    });
    expect(booked.ok()).toBe(true);
    slug = (await booked.json()).data.slug;
    const accepted = await request.post(
      `${API_URL}/lawyer/consultations/${slug}/accept`,
      { headers: lawyerHeaders },
    );
    expect(accepted.ok()).toBe(true);
    // Only an in_progress consultation may be talked in (§4); its hour is
    // moved rather than waited for.
    await startConsultationNow(slug);

    lawyerPage = await (await browser.newContext()).newPage();
    await useSession(lawyerPage, lawyer.session);
    clientPage = await (await browser.newContext()).newPage();
    await useSession(clientPage, client);
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, lawyerEmail);
    await deleteUserByEmail(request, admin, clientEmail);
    await lawyerPage?.context().close();
    await clientPage?.context().close();
  });

  test("the client finds the room on their consultation and writes", async () => {
    await openThread(clientPage, "client");
    const panel = clientPage.getByTestId("chat-panel");
    await expect(panel).toContainText(lawyerName);
    await expect(panel).toContainText("Tư vấn hợp đồng dân sự");

    await clientPage.getByTestId("chat-input").fill("Chào luật sư, tôi cần tư vấn.");
    await clientPage.getByTestId("chat-send").click();
    await expect(panel).toContainText("Chào luật sư, tôi cần tư vấn.");
    await expect(clientPage.getByTestId("chat-input")).toHaveValue("");
    // The list beside it follows our own message without a reload: we get
    // no hint about what we sent ourselves.
    await expect(
      clientPage.getByTestId("conversation-row").first(),
    ).toContainText("Chào luật sư, tôi cần tư vấn.");
  });

  test("the lawyer sees it and answers", async () => {
    await openThread(lawyerPage, "lawyer");
    const panel = lawyerPage.getByTestId("chat-panel");
    await expect(panel).toContainText(clientName);
    await expect(panel).toContainText("Chào luật sư, tôi cần tư vấn.");

    await lawyerPage.getByTestId("chat-input").fill("Chào bạn, bạn gửi hợp đồng nhé.");
    await lawyerPage.getByTestId("chat-send").click();
    await expect(panel).toContainText("Chào bạn, bạn gửi hợp đồng nhé.");
  });

  test("the answer reaches the client without reloading the page", async () => {
    // No Agora account in the local stack, so this is the polling
    // fallback doing the delivery.
    await expect(clientPage.getByTestId("chat-panel")).toContainText(
      "Chào bạn, bạn gửi hợp đồng nhé.",
      { timeout: SYNC_TIMEOUT_MS },
    );
  });

  // The bell is for someone who is not looking at the room: the backend
  // sends one per thread while it is unread (notifyOnce), and it has to
  // land in the room itself — the consultation page only links on to it,
  // so stopping there would cost the reader a second click.
  test("the lawyer's message leaves a line in the client's bell", async () => {
    await clientPage.goto("/consultations");
    await clientPage.getByRole("button", { name: "Thông báo" }).click();
    const line = clientPage.getByText(`${lawyerName} đã nhắn cho bạn`);
    await expect(line).toBeVisible();
    await line.click();
    await expect(clientPage).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
    await expect(clientPage.getByTestId("chat-panel")).toContainText(
      "Chào bạn, bạn gửi hợp đồng nhé.",
    );
  });

  test("the client sends a file and the lawyer opens it", async () => {
    await openThread(clientPage, "client");
    const panel = clientPage.getByTestId("chat-panel");
    // The caption in the composer rides along with the file.
    await clientPage.getByTestId("chat-input").fill("Hợp đồng của em đây.");
    await clientPage.getByTestId("chat-file-input").setInputFiles({
      name: "hop-dong.png",
      mimeType: "image/png",
      buffer: PNG,
    });
    // The file waits in the composer, where it can still be taken off,
    // and only goes when the message is sent.
    const draft = clientPage.getByTestId("chat-attachment-draft");
    await expect(draft).toContainText("hop-dong.png");
    await draft.getByTestId("chat-attachment-remove").click();
    await expect(draft).toHaveCount(0);
    // Several files ride in one message, like the AI composer's.
    await clientPage.getByTestId("chat-file-input").setInputFiles([
      { name: "hop-dong.png", mimeType: "image/png", buffer: PNG },
      { name: "phu-luc.png", mimeType: "image/png", buffer: PNG },
    ]);
    await expect(
      clientPage.getByTestId("chat-attachment-draft"),
    ).toContainText("phu-luc.png");
    await clientPage.getByTestId("chat-send").click();
    await expect(panel).toContainText("Hợp đồng của em đây.");
    await expect(panel.getByTestId("chat-attachment").first()).toBeVisible();
    await expect(panel.getByTestId("chat-attachment")).toHaveCount(2);
    await expect(clientPage.getByTestId("chat-input")).toHaveValue("");

    // The other side can open it too, which the AI chat's attachments do
    // not allow (§3.2).
    await openThread(lawyerPage, "lawyer");
    // Both files arrived on the other side; one of them is enough to
    // prove it is served.
    const links = lawyerPage.getByTestId("chat-panel").getByTestId("chat-attachment");
    await expect(links).toHaveCount(2);
    const link = links.first();
    const href = await link.getAttribute("href");
    const served = await lawyerPage.request.get(href!);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toBe("image/png");
  });

  test("a file of the wrong kind is refused with a reason", async () => {
    await openThread(clientPage, "client");
    // A .png name over HTML bytes: the backend judges the content, so the
    // declared type does not get it through.
    await clientPage.getByTestId("chat-file-input").setInputFiles({
      name: "khong-phai-anh.png",
      mimeType: "image/png",
      buffer: Buffer.from("<html><script>alert(1)</script></html>"),
    });
    await clientPage.getByTestId("chat-send").click();
    await expect(clientPage.getByTestId("chat-file-error")).toContainText(
      "Chỉ gửi được file PDF, JPG, PNG hoặc WEBP",
    );
  });

  test("the thread is in both inboxes", async () => {
    await clientPage.goto("/messages");
    const clientRow = clientPage.getByTestId("conversation-row").first();
    await expect(clientRow).toContainText(lawyerName);
    // The newest message is now the file the client sent, previewed by
    // its caption.
    await expect(clientRow).toContainText("Hợp đồng của em đây.");
    await clientRow.click();
    await expect(clientPage.getByTestId("chat-panel")).toContainText(
      "Chào luật sư, tôi cần tư vấn.",
    );

    await lawyerPage.goto("/lawyer/messages");
    const lawyerRow = lawyerPage.getByTestId("conversation-row").first();
    await expect(lawyerRow).toContainText(clientName);
    // The lawyer read the client's messages by opening the room, so there
    // is nothing unread left to badge.
    await expect(lawyerRow).toContainText("Hợp đồng của em đây.");
  });

  // A file sent with nothing typed: the inbox has to say what was sent,
  // because the name the sender's phone gave it says nothing to the
  // reader (previewOfAttachments on the backend).
  test("a file sent without a caption previews by its kind", async () => {
    await openThread(clientPage, "client");
    await clientPage.getByTestId("chat-file-input").setInputFiles({
      name: "istockphoto-1151557689-612x612.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("ffd8ffe000104a46494600", "hex"),
    });
    await clientPage.getByTestId("chat-send").click();
    await expect(
      clientPage.getByTestId("chat-attachment").last(),
    ).toBeVisible();

    await clientPage.goto("/messages");
    const row = clientPage.getByTestId("conversation-row").first();
    await expect(row).toContainText("Đã gửi 1 ảnh");
    await expect(row).not.toContainText("istockphoto");
  });

  // Touching the room is reading it: the dot goes as soon as the reader
  // puts the cursor in the composer, not a sync cycle later.
  test("opening a thread clears its unread dot", async () => {
    await openThread(lawyerPage, "lawyer");
    await lawyerPage.getByTestId("chat-input").fill("Tôi đã xem ảnh của bạn.");
    await lawyerPage.getByTestId("chat-send").click();

    await clientPage.goto("/messages");
    const row = clientPage.getByTestId("conversation-row").first();
    await expect(row.getByTestId("conversation-unread")).toBeVisible({
      timeout: SYNC_TIMEOUT_MS,
    });

    await row.click();
    await clientPage.getByTestId("chat-input").click();
    await expect(row.getByTestId("conversation-unread")).toHaveCount(0);
  });

  // The details column is the reader's choice, and it outlives the page.
  test("the details column can be hidden, and stays hidden", async () => {
    // Only a screen wide enough to hold three columns offers the toggle.
    await clientPage.setViewportSize({ width: 1440, height: 900 });
    await clientPage.goto("/messages");
    await clientPage.getByTestId("conversation-row").first().click();

    const details = clientPage.getByTestId("thread-details");
    const toggle = clientPage.getByTestId("messenger-details-toggle");
    await expect(details).toBeVisible();

    await toggle.click();
    await expect(details).toHaveCount(0);

    await clientPage.reload();
    await expect(clientPage.getByTestId("messenger")).toBeVisible();
    await expect(details).toHaveCount(0);

    // Put it back, so the next test sees the screen the others expect.
    await clientPage.getByTestId("messenger-details-toggle").click();
    await expect(details).toBeVisible();
  });

  // The dock: the messenger in the corner of every other page. What
  // matters is that it keeps its place while the reader moves around the
  // site, because its state is in the store and not in the URL.
  test("the dock writes from any page and keeps its thread while browsing", async () => {
    await clientPage.goto("/lawyers");
    await clientPage.getByTestId("chat-dock-launcher").click();
    const dock = clientPage.getByTestId("chat-dock");
    await expect(dock.getByTestId("messenger-threads")).toBeVisible();

    await dock.getByTestId("conversation-row").first().click();
    await expect(dock.getByTestId("chat-panel")).toContainText(lawyerName);
    await dock.getByTestId("chat-input").fill("Gửi từ dock.");
    await dock.getByTestId("chat-send").click();
    await expect(dock.getByTestId("chat-panel")).toContainText("Gửi từ dock.");

    // Another page, without a reload: the window is still open on the
    // same thread.
    await clientPage
      .getByRole("banner")
      .getByRole("link", { name: "LegalMateVN" })
      .click();
    await expect(clientPage).toHaveURL(/\/$/);
    await expect(dock.getByTestId("chat-panel")).toContainText("Gửi từ dock.");

    // Minimized it is out of the way, and the launcher brings back the
    // same thread.
    await dock.getByTestId("chat-dock-minimize").click();
    await expect(dock).toHaveCount(0);
    await clientPage.getByTestId("chat-dock-launcher").click();
    await expect(dock.getByTestId("chat-panel")).toContainText("Gửi từ dock.");

    // Closing is done with that conversation: the next open starts on the
    // list again.
    await dock.getByTestId("chat-dock-close").click();
    await clientPage.getByTestId("chat-dock-launcher").click();
    await expect(dock.getByTestId("messenger-threads")).toBeVisible();
    await dock.getByTestId("chat-dock-close").click();
  });

  // A pair keeps one thread across every consultation they have together
  // and messages are kept for three years (§3.2), so the room has to be
  // able to read back past the page it opens on.
  test("the thread reads back past the page it opens on", async ({
    request,
  }) => {
    test.setTimeout(120_000);
    const detail = await request.get(`${API_URL}/consultations/${slug}`, {
      headers: { Authorization: `Bearer ${client.token}` },
    });
    const conversationSlug: string = (await detail.json()).data
      .conversationSlug;

    // Enough to push the opening page past the oldest message.
    for (let number = 1; number <= 55; number += 1) {
      const sent = await request.post(
        `${API_URL}/conversations/${conversationSlug}/messages`,
        {
          headers: { Authorization: `Bearer ${client.token}` },
          data: {
            content: `Tin cũ số ${number}`,
            clientMessageId: crypto.randomUUID(),
          },
        },
      );
      expect(sent.ok()).toBe(true);
    }

    await clientPage.goto(`/messages/${conversationSlug}`);
    const panel = clientPage.getByTestId("chat-panel");
    await expect(panel).toContainText("Tin cũ số 55");
    // The first message of the run is older than the page the room opens
    // on, so it cannot be there yet.
    await expect(panel.getByText("Tin cũ số 1", { exact: true })).toHaveCount(0);

    // Scrolling to the top is the ask for the page above.
    await clientPage.getByTestId("chat-thread").evaluate((box) => {
      box.scrollTop = 0;
    });
    await expect(panel.getByText("Tin cũ số 1", { exact: true })).toBeVisible();
    // Reading back does not throw away what was already there.
    await expect(panel).toContainText("Tin cũ số 55");
    // Older messages go in ABOVE the line being read, so the view has to
    // move down by exactly as much as the thread grew. Left alone it
    // would stay at the top, which reads as a jump to the oldest message.
    await expect
      .poll(() =>
        clientPage.getByTestId("chat-thread").evaluate((box) => box.scrollTop),
      )
      .toBeGreaterThan(0);
  });

  // The lawyer portal's sidebar carries the same count as the client
  // header's menu, so a lawyer working on any page of the portal can see
  // that something is waiting without the dock being open.
  test("the lawyer's sidebar counts unread messages", async () => {
    // Read everything first, so what the badge shows next is only what
    // this test sends.
    await openThread(lawyerPage, "lawyer");
    await lawyerPage.getByTestId("chat-input").click();
    await lawyerPage.goto("/lawyer/consultations");
    const badge = lawyerPage.getByTestId("lawyer-nav-unread");
    await expect(badge).toHaveCount(0);

    await openThread(clientPage, "client");
    await clientPage.getByTestId("chat-input").fill("Luật sư xem giúp em với.");
    await clientPage.getByTestId("chat-send").click();
    await expect(badge).toBeVisible({ timeout: SYNC_TIMEOUT_MS });

    // Reading the thread puts it out at once, like the dot in the list.
    await lawyerPage.getByRole("link", { name: "Tin nhắn" }).click();
    await lawyerPage.getByTestId("conversation-row").first().click();
    await lawyerPage.getByTestId("chat-input").click();
    await expect(badge).toHaveCount(0);
  });

  let questionId = "";

  // §3.2: a reply quotes the message it answers, and pressing the quote
  // takes the reader back to it.
  test("the lawyer replies to a message and the quote leads back to it", async () => {
    await openThread(clientPage, "client");
    await clientPage.getByTestId("chat-input").fill("Câu hỏi cần trả lời riêng.");
    await clientPage.getByTestId("chat-send").click();

    await openThread(lawyerPage, "lawyer");
    const panel = lawyerPage.getByTestId("chat-panel");
    // By id: once answered, the reply quotes the same words.
    questionId = (await panel
      .getByTestId("chat-message")
      .filter({ hasText: "Câu hỏi cần trả lời riêng." })
      .last()
      .getAttribute("data-message-id"))!;
    const original = panel.locator(`[data-message-id="${questionId}"]`);
    await original.hover();
    await original.getByTestId("chat-action-reply").click();
    await expect(lawyerPage.getByTestId("chat-reply-bar")).toContainText(
      `Đang trả lời ${clientName}`,
    );
    await lawyerPage.getByTestId("chat-input").fill("Đây là câu trả lời.");
    await lawyerPage.getByTestId("chat-send").click();
    await expect(lawyerPage.getByTestId("chat-reply-bar")).toHaveCount(0);
    const reply = panel
      .getByTestId("chat-message")
      .filter({ hasText: "Đây là câu trả lời." })
      .last();
    await expect(reply.getByTestId("chat-quote")).toContainText(
      "Câu hỏi cần trả lời riêng.",
    );

    // The client gets the quote with the answer, and it is "Bạn" there.
    const clientReply = clientPage
      .getByTestId("chat-message")
      .filter({ hasText: "Đây là câu trả lời." })
      .last();
    await expect(clientReply.getByTestId("chat-quote")).toContainText("Bạn", {
      timeout: SYNC_TIMEOUT_MS,
    });
    await clientReply.getByTestId("chat-quote").click();
    await expect(
      clientPage.locator(`[data-message-id="${questionId}"]`),
    ).toHaveClass(/ring-4/);
  });

  test("a reaction reaches the other side, and a second one replaces it", async () => {
    const panel = lawyerPage.getByTestId("chat-panel");
    const message = panel.locator(`[data-message-id="${questionId}"]`);
    await message.hover();
    await message.getByTestId("chat-action-react").click();
    await message.getByTestId("chat-reaction-option").filter({ hasText: "👍" }).click();
    await expect(message.getByTestId("chat-reaction-chip")).toHaveText("👍");

    // One reaction per person: another one replaces it.
    await message.hover();
    await message.getByTestId("chat-action-react").click();
    await message.getByTestId("chat-reaction-option").filter({ hasText: "❤️" }).click();
    await expect(message.getByTestId("chat-reaction-chip")).toHaveText("❤️");

    const onClient = clientPage.locator(`[data-message-id="${questionId}"]`);
    await expect(onClient.getByTestId("chat-reaction-chip")).toHaveText("❤️", {
      timeout: SYNC_TIMEOUT_MS,
    });
  });

  test("the emoji picker puts an emoji where the caret is", async () => {
    const input = clientPage.getByTestId("chat-input");
    await input.fill("Cảm ơn luật sư");
    await clientPage.getByTestId("chat-emoji").click();
    await clientPage
      .getByTestId("chat-emoji-option")
      .filter({ hasText: "🙏" })
      .click();
    await expect(input).toHaveValue("Cảm ơn luật sư🙏");
    await clientPage.getByTestId("chat-send").click();
    await expect(clientPage.getByTestId("chat-panel")).toContainText(
      "Cảm ơn luật sư🙏",
    );
  });

  // "Đã xem" hangs off the readAt the backend already keeps.
  test("my newest message says when the other side has seen it", async () => {
    const status = clientPage.getByTestId("chat-read-status");
    await expect(status).toHaveCount(1);
    await openThread(lawyerPage, "lawyer");
    await expect(status).toContainText("Đã xem", { timeout: SYNC_TIMEOUT_MS });
  });

  // A call is written into the thread by the backend when it closes (§4,
  // "Cuộc gọi trong luồng tin"); placing a real one needs Agora, so the
  // three outcomes are added to the page the room reads (that the backend
  // writes and words them is covered by consultation-call.e2e-spec.ts).
  test("calls in the thread say how they went, from this side", async ({
    request,
  }) => {
    const detail = await request.get(`${API_URL}/consultations/${slug}`, {
      headers: { Authorization: `Bearer ${client.token}` },
    });
    const conversationSlug: string = (await detail.json()).data
      .conversationSlug;
    const at = new Date().toISOString();
    const call = (
      id: string,
      mine: boolean,
      outcome: "answered" | "missed" | "declined",
      durationSeconds = 0,
    ) => ({
      id,
      conversationSlug,
      consultationSlug: slug,
      type: "call",
      content: "",
      attachments: null,
      mine,
      readAt: at,
      createdAt: at,
      replyTo: null,
      reactions: [],
      recalled: false,
      changedAt: at,
      call: { outcome, durationSeconds },
    });
    const history = `${API_URL}/conversations/${conversationSlug}/messages`;
    // Every newest page the room asks for while this test looks: the room
    // fetches it more than once as it opens (and again on each sync), and
    // an unpatched answer would replace the patched one. Taken off again
    // at the end, so nothing is left patched for the tests after this one.
    const opening = (url: URL) => url.href.split("?")[0] === history;
    await clientPage.route(opening, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      // Newest first: these three are the latest lines of the thread.
      body.data.messages.unshift(
        call("e2e-call-declined", true, "declined"),
        call("e2e-call-missed", false, "missed"),
        call("e2e-call-answered", true, "answered", 90),
      );
      await route.fulfill({ response, json: body });
    });

    await clientPage.goto(`/messages/${conversationSlug}`);
    const calls = clientPage.getByTestId("chat-call");
    await expect(calls).toHaveCount(3);
    const answered = calls.and(clientPage.locator('[data-outcome="answered"]'));
    await expect(answered).toContainText("Cuộc gọi đi");
    await expect(answered).toContainText("1 phút 30 giây");
    // The lawyer called and the client did not pick up.
    await expect(
      calls.and(clientPage.locator('[data-outcome="missed"]')),
    ).toContainText("Cuộc gọi nhỡ");
    await expect(
      calls.and(clientPage.locator('[data-outcome="declined"]')),
    ).toContainText("Cuộc gọi bị từ chối");
    // A record of a call: nothing to reply to, react to or unsend.
    await expect(calls.getByTestId("chat-message-actions")).toHaveCount(0);
    // "Seen" stays on the last message the client actually wrote.
    await expect(calls.getByTestId("chat-read-status")).toHaveCount(0);
    await expect(clientPage.getByTestId("chat-read-status")).toHaveCount(1);

    // Back to the room as the tests after this one expect it.
    await clientPage.unroute(opening);
    await openThread(clientPage, "client");
  });

  test("the client unsends a message, and both sides only see that it was", async () => {
    await clientPage.getByTestId("chat-input").fill("Tin gửi nhầm phòng.");
    await clientPage.getByTestId("chat-send").click();
    const mine = clientPage
      .getByTestId("chat-message")
      .filter({ hasText: "Tin gửi nhầm phòng." })
      .last();
    const id = await mine.getAttribute("data-message-id");
    await mine.hover();
    await mine.getByTestId("chat-action-more").click();
    await clientPage.getByTestId("chat-action-recall").click();
    await clientPage.getByTestId("chat-recall-confirm").click();
    const recalled = clientPage.locator(`[data-message-id="${id}"]`);
    await expect(recalled.getByTestId("chat-recalled")).toHaveText(
      "Tin nhắn đã được thu hồi",
    );
    await expect(clientPage.getByTestId("chat-panel")).not.toContainText(
      "Tin gửi nhầm phòng.",
    );

    const onLawyer = lawyerPage.locator(`[data-message-id="${id}"]`);
    await expect(onLawyer.getByTestId("chat-recalled")).toBeVisible({
      timeout: SYNC_TIMEOUT_MS,
    });
    await expect(lawyerPage.getByTestId("chat-panel")).not.toContainText(
      "Tin gửi nhầm phòng.",
    );
  });

  // Recorded with Chromium's fake microphone (playwright.config.ts): the
  // clip goes up as a voice message and plays from the bubble.
  test("the client records and sends a voice message with its waveform", async () => {
    await clientPage.context().grantPermissions(["microphone"]);
    await clientPage.getByTestId("chat-record").click();
    // The first microphone of a browser can take a moment to open.
    await expect(clientPage.getByTestId("chat-recording")).toBeVisible({
      timeout: 15_000,
    });
    await expect(clientPage.getByTestId("chat-recording-time")).toHaveText(
      "0:02",
      { timeout: 10_000 },
    );
    // The fake microphone plays a steady beep: the live bars show it.
    await expect(
      clientPage.getByTestId("chat-recording-levels").locator("[data-level]").first(),
    ).toBeVisible();
    const uploaded = clientPage.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().includes("/messages/voice"),
    );
    await clientPage.getByTestId("chat-recording-send").click();
    // The levels the recorder heard went up with the clip and came back.
    const sent = (await (await uploaded).json()).data;
    const waveform: number[] = sent.attachments[0].waveform;
    expect(waveform.length).toBeGreaterThanOrEqual(10);
    expect(waveform.length).toBeLessThanOrEqual(48);
    expect(waveform.every((level) => level >= 0 && level <= 100)).toBe(true);
    // A beep, not silence.
    expect(Math.max(...waveform)).toBeGreaterThan(20);
    const clip = clientPage.getByTestId("chat-voice").last();
    await expect(clip).toBeVisible();
    await expect(clip.getByTestId("chat-voice-duration")).toHaveText(/0:0[2-4]/);
    await expect(
      clip.getByTestId("chat-voice-waveform").locator("[data-level]"),
    ).toHaveCount(28);

    const onLawyer = lawyerPage.getByTestId("chat-voice").last();
    await expect(onLawyer).toBeVisible({ timeout: SYNC_TIMEOUT_MS });
    // The other side draws the same bars.
    const lawyerBars = await onLawyer
      .getByTestId("chat-voice-waveform")
      .locator("[data-level]")
      .evaluateAll((bars) => bars.map((bar) => Number(bar.getAttribute("data-level"))));
    const clientBars = await clip
      .getByTestId("chat-voice-waveform")
      .locator("[data-level]")
      .evaluateAll((bars) => bars.map((bar) => Number(bar.getAttribute("data-level"))));
    expect(lawyerBars).toEqual(clientBars);
    const src = await onLawyer.locator("audio").getAttribute("src");
    const served = await lawyerPage.request.get(src!, {
      headers: { Range: "bytes=0-1" },
    });
    expect(served.status()).toBe(206);
    expect(served.headers()["content-type"]).toMatch(/^audio\//);
  });

  // A chat-only service: the call buttons stay in the header, dimmed,
  // and pressing one says why.
  test("the call buttons are there and say why this one cannot call", async () => {
    await clientPage.getByTestId("call-start").click();
    await expect(clientPage.getByTestId("call-blocked-hint")).toContainText(
      "chỉ có nhắn tin",
    );
  });

  test("the room opens before the start, and says it has not started yet", async () => {
    // Inside the 5-minute window of §1: the client may write ahead.
    await confirmConsultationStartingIn(slug, 3);
    await openThread(clientPage, "client");
    const panel = clientPage.getByTestId("chat-panel");
    await expect(panel).toContainText("chưa tới giờ");
    await clientPage.getByTestId("chat-input").fill("Em gửi trước hợp đồng nhé.");
    await clientPage.getByTestId("chat-send").click();
    await expect(panel).toContainText("Em gửi trước hợp đồng nhé.");

    // Further out than the window: closed again, and the line says when it
    // opens.
    await confirmConsultationStartingIn(slug, 90);
    await clientPage.reload();
    await expect(clientPage.getByTestId("chat-blocked")).toContainText(
      "Phòng mở trước giờ hẹn 5 phút",
    );

    // Put it back for the tests that follow.
    await startConsultationNow(slug);
  });

  test("the lawyer can switch being ready for an instant consultation", async () => {
    await lawyerPage.goto("/lawyer/consultations");
    const toggle = lawyerPage.getByTestId("availability-toggle");
    await expect(toggle).toBeVisible();
    const sw = toggle.getByRole("switch");
    // The heartbeat from this tab is what makes them online, so the
    // switch is usable rather than greyed out.
    await expect(sw).toBeEnabled({ timeout: SYNC_TIMEOUT_MS });
    await sw.click();
    await expect(sw).toBeChecked();
    await sw.click();
    await expect(sw).not.toBeChecked();
  });

  // §4, "Kết thúc": a few minutes past the end to finish the sentence,
  // then the room closes by itself, and the lawyer is sent to the outcome.
  test("the room counts down after the end, then closes by itself", async () => {
    await endConsultationSecondsAgo(slug, 60);
    await openThread(clientPage, "client");
    await expect(clientPage.getByTestId("chat-room-closing")).toContainText(
      "Phòng sẽ đóng sau",
    );
    // Still open meanwhile.
    await clientPage.getByTestId("chat-input").fill("Cảm ơn luật sư ạ.");
    await clientPage.getByTestId("chat-send").click();
    await expect(clientPage.getByTestId("chat-panel")).toContainText(
      "Cảm ơn luật sư ạ.",
    );

    // Two seconds before the room closes: both rooms close on their own.
    await endConsultationSecondsAgo(slug, 5 * 60 - 2);
    await clientPage.reload();
    await openThread(lawyerPage, "lawyer");
    await expect(clientPage.getByTestId("chat-blocked")).toContainText(
      "Luật sư sẽ gửi kết quả tư vấn",
    );
    await expect(clientPage.getByTestId("chat-input")).toHaveCount(0);
    await expect(lawyerPage.getByTestId("chat-blocked")).toContainText(
      "Hãy gửi kết quả tư vấn",
    );
    await lawyerPage.getByTestId("chat-send-outcome").click();
    await expect(lawyerPage).toHaveURL(new RegExp(`/lawyer/consultations/${slug}$`));
  });

  // Once its room has closed the cron moves it to awaiting_summary: a tab
  // of its own on both sides, until the outcome completes it.
  test("a consultation waiting for its outcome has its own tab", async () => {
    await runOutConsultation(slug);
    await lawyerPage.goto("/lawyer/consultations");
    await lawyerPage.getByRole("tab", { name: "Chờ gửi kết quả" }).click();
    const lawyerRows = lawyerPage.getByTestId("consultation-row");
    await expect(lawyerRows).toHaveCount(1);
    await expect(lawyerRows.first()).toContainText("Chờ kết quả");
    await lawyerPage.getByRole("tab", { name: "Đang diễn ra" }).click();
    await expect(lawyerPage.getByText("Không có buổi tư vấn nào đang diễn ra.")).toBeVisible();

    await clientPage.goto("/consultations");
    await clientPage.getByRole("tab", { name: "Chờ kết quả" }).click();
    await expect(clientPage.getByTestId("consultation-row")).toHaveCount(1);
    await clientPage.goto(`/consultations/${slug}`);
    await expect(clientPage.getByTestId("consultation-status")).toHaveText("Chờ kết quả");
    await expect(clientPage.getByTestId("consultation-notice")).toContainText(
      "Luật sư sẽ gửi kết quả tư vấn cho bạn",
    );
  });

  test("the composer closes once the consultation is over", async () => {
    await lawyerPage.goto(`/lawyer/consultations/${slug}`);
    await lawyerPage.getByRole("button", { name: "Gửi kết quả tư vấn" }).click();
    const dialog = lawyerPage.getByRole("dialog");
    await dialog.getByLabel("Tóm tắt buổi tư vấn").fill("Đã tư vấn về hợp đồng thuê nhà.");
    await dialog.getByLabel("Căn cứ pháp lý").fill("Bộ luật Dân sự 2015, Điều 472.");
    await dialog.getByLabel("Khuyến nghị").fill("Ký phụ lục xác nhận thời hạn thuê.");
    await dialog.getByRole("button", { name: "Gửi và hoàn thành" }).click();
    await expect(dialog).toBeHidden();

    // The outcome closed the composer; the thread says so.
    await openThread(lawyerPage, "lawyer");
    await expect(lawyerPage.getByTestId("chat-blocked")).toContainText(
      "Chỉ nhắn tin được khi buổi tư vấn đang diễn ra",
    );
    // The history stays readable: it is the evidence in a dispute (§7).
    // The thread is long by now, so the opening message is a page back —
    // reading back has to keep working once the composer is shut.
    await lawyerPage.getByTestId("chat-thread").evaluate((box) => {
      box.scrollTop = 0;
    });
    await expect(lawyerPage.getByTestId("chat-panel")).toContainText(
      "Chào luật sư, tôi cần tư vấn.",
    );
  });
});
