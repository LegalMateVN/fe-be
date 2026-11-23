import { expect, test } from "@playwright/test";

import { startConsultationNow } from "./db";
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
import type { ChatRoom } from "@/types/conversation";

// Step 8 of phase2-data-model.md (§4, "Gọi điện trong phiên") through the
// UI. Audio needs a real Agora account, which the local stack does not
// have, so this covers what the browser decides on its own: that the room
// says calling is off instead of offering a button that cannot work, and
// that the call strip renders the right thing for a call in each state.
// The call's own lifecycle is covered against the real database by
// consultation-call.e2e-spec.ts.
test.describe.serial("calling inside a consultation", () => {
  const suffix = uniqueSuffix();
  const lawyerEmail = `e2e-call-lawyer-${suffix}@example.com`;
  const lawyerName = `Luật sư Gọi Điện ${suffix}`;
  const clientEmail = `e2e-call-client-${suffix}@example.com`;

  const day = new Date();
  day.setDate(day.getDate() + 2);
  const at = (hours: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, 0);

  let admin: Session;
  let lawyer: ApprovedLawyer;
  let client: Session;
  let slug = "";
  let conversationSlug = "";
  // Whether this deployment can place calls at all — the backend's own
  // answer, which the room renders from.
  let canCall = false;

  test.beforeAll(async ({ request }) => {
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
    // A service hired as a call: only those may be called in.
    const service = await request.post(`${API_URL}/lawyers/me/services`, {
      headers: lawyerHeaders,
      data: {
        practiceAreaId: areas.find((area) => area.slug === "dan-su")!.id,
        name: "Tư vấn qua điện thoại",
        allowsCall: true,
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
        name: `Khách Gọi Điện ${suffix}`,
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
        // The client is the one who decides this is a call (§3.1); the
        // service only allows it.
        channel: "call",
        startAt: at(8).toISOString(),
        problemDescription: "Tôi muốn được tư vấn qua điện thoại.",
      },
    });
    expect(booked.ok()).toBe(true);
    slug = (await booked.json()).data.slug;
    const accepted = await request.post(
      `${API_URL}/lawyer/consultations/${slug}/accept`,
      { headers: lawyerHeaders },
    );
    expect(accepted.ok()).toBe(true);
    // A call is only possible while the consultation runs (§4).
    await startConsultationNow(slug);

    const detail = await request.get(`${API_URL}/consultations/${slug}`, {
      headers: { Authorization: `Bearer ${client.token}` },
    });
    conversationSlug = (await detail.json()).data.conversationSlug;
    const room = await request.get(
      `${API_URL}/conversations/${conversationSlug}`,
      { headers: { Authorization: `Bearer ${client.token}` } },
    );
    canCall = (await room.json()).data.canCall;
  });

  test.afterAll(async ({ request }) => {
    await deleteUserByEmail(request, admin, lawyerEmail);
    await deleteUserByEmail(request, admin, clientEmail);
  });

  // The room polls, so a patched request can still be in flight when a test
  // has already passed; closing the page under it would fail that test.
  test.afterEach(async ({ page }) => {
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });

  // Whether a call can be placed depends on the deployment's Agora keys, so
  // the room is checked against what the backend says rather than against
  // one assumed setup. The buttons are there either way, like a chat app
  // keeps them; without Agora they are dimmed and pressing one says why.
  test("offers a call, or says calling is off — whichever is true here", async ({
    page,
  }) => {
    await useSession(page, client);
    // The consultation points at the thread; the room (and its call
    // strip) lives in the messenger now.
    await page.goto(`/consultations/${slug}`);
    await page.getByTestId("open-chat").click();
    await expect(page.getByTestId("chat-panel")).toBeVisible();

    await expect(page.getByTestId("call-start")).toBeVisible();
    await expect(page.getByTestId("call-start-video")).toBeVisible();
    if (canCall) {
      await expect(page.getByTestId("call-start")).not.toHaveAttribute(
        "data-blocked",
        "true",
      );
    } else {
      await expect(page.getByTestId("call-start")).toHaveAttribute(
        "data-blocked",
        "true",
      );
      await page.getByTestId("call-start").click();
      await expect(page.getByTestId("call-blocked-hint")).toContainText(
        "Tính năng gọi điện chưa được bật",
      );
    }
    // Chat is unaffected either way: it has its own fallback.
    await expect(page.getByTestId("chat-input")).toBeVisible();
  });

  // The two states below need an Agora account the local stack has not
  // got, so the room's own answer is patched on the way back to the
  // browser. Everything patched here is checked for real against the
  // database in consultation-call.e2e-spec.ts; what is being tested is
  // what the browser does with it.
  const patchRoom = (patch: Partial<ChatRoom>) => async (route: {
    fetch: () => Promise<{ json: () => Promise<{ data: ChatRoom }> }>;
    fulfill: (response: { json: unknown }) => Promise<void>;
  }) => {
    const body = await (await route.fetch()).json();
    await route.fulfill({
      json: { ...body, data: { ...body.data, ...patch } },
    });
  };

  // Only the room itself: /conversations/current-call is a different
  // answer altogether (it feeds the ringer), and patching a room over it
  // would hand the ringer something that is not a call.
  // One segment only, so sending and opening the room (which answer 204)
  // are left alone.
  const roomRoute = (url: URL) =>
    /^\/conversations\/[^/]+$/.test(url.pathname) &&
    !url.pathname.endsWith("/current-call");

  test("offers the call button once calling is available", async ({ page }) => {
    await useSession(page, client);
    await page.route(
      roomRoute,
      patchRoom({ canCall: true, callBlockedReason: null }),
    );
    await page.goto(`/consultations/${slug}`);
    await page.getByTestId("open-chat").click();
    await expect(page.getByTestId("call-start")).toBeVisible();
    await expect(page.getByTestId("call-start")).not.toHaveAttribute(
      "data-blocked",
      "true",
    );
  });

  // A chat-only consultation keeps the buttons too, and says why they do
  // nothing rather than leaving the reader to wonder where calling went.
  test("explains why a chat-only consultation cannot call", async ({ page }) => {
    await useSession(page, client);
    await page.route(
      roomRoute,
      patchRoom({ canCall: false, callBlockedReason: "not_a_call_service" }),
    );
    await page.goto(`/consultations/${slug}`);
    await page.getByTestId("open-chat").click();
    const video = page.getByTestId("call-start-video");
    await expect(video).toHaveAttribute("data-blocked", "true");
    await video.click();
    await expect(page.getByTestId("call-blocked-hint")).toContainText(
      "chỉ có nhắn tin",
    );
    // Nothing was opened: no call window, still the same page.
    expect(page.context().pages()).toHaveLength(1);
  });

  test("shows a call coming in from the other side", async ({ page }) => {
    await useSession(page, client);
    const startedAt = new Date();
    await page.route(
      roomRoute,
      patchRoom({
        canCall: true,
        callBlockedReason: null,
        activeCall: {
          callId: 1,
          startedAt: startedAt.toISOString(),
          answeredAt: null,
          // The lawyer is the one calling.
          mine: false,
          ringingUntil: new Date(startedAt.getTime() + 45_000).toISOString(),
        },
      }),
    );
    await page.goto(`/consultations/${slug}`);
    await page.getByTestId("open-chat").click();
    await expect(page.getByTestId("call-status")).toContainText(lawyerName);
    await expect(page.getByTestId("call-answer")).toBeVisible();
    // Hanging up on a call that is ringing for us reads as refusing it.
    await expect(page.getByTestId("call-hangup")).toContainText("Từ chối");
  });

  // A call gets a window of its own (§4): the room only opens it, so the
  // conversation stays on screen behind the call.
  test("pressing call opens the call's own window", async ({ page }) => {
    await useSession(page, client);
    await page.route(
      roomRoute,
      patchRoom({ canCall: true, callBlockedReason: null }),
    );
    await page.goto(`/consultations/${slug}`);
    await page.getByTestId("open-chat").click();

    const [called] = await Promise.all([
      page.waitForEvent("popup"),
      page.getByTestId("call-start").click(),
    ]);
    await expect(called).toHaveURL(new RegExp(`/call/${conversationSlug}$`));
    // The page behind it is untouched — that is the point of a window.
    await expect(page.getByTestId("chat-input")).toBeVisible();
    await called.close();
    // The room behind it keeps polling; dropping the patch first stops a
    // reply being handed to a handler while the context is closing.
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });

  // The window needs a real Agora account to carry sound, which the local
  // stack has not got; what it must do either way is say so rather than
  // sit there silent.
  test("the call window says when calling is off", async ({ page }) => {
    test.skip(canCall, "This deployment can really place calls.");
    await useSession(page, client);
    await page.goto(`/call/${conversationSlug}`);
    await expect(page.getByTestId("call-window")).toContainText(
      "chưa được bật",
    );
  });

  // The ring has to reach the person wherever they are, not only in the
  // room (§4). The call itself is fabricated here; that the backend
  // reports it from the person's side is checked in
  // consultation-call.e2e-spec.ts.
  test("a call rings on any page, and answering opens the window", async ({
    page,
  }) => {
    await useSession(page, client);
    const startedAt = new Date();
    await page.route(`${API_URL}/conversations/current-call`, (route) =>
      route.fulfill({
        json: {
          statusCode: 200,
          message: "OK",
          data: {
            conversationSlug,
            consultationSlug: slug,
            serviceName: "Tư vấn qua điện thoại",
            otherParty: {
              name: lawyerName,
              avatarUrl: null,
              isDeleted: false,
              isActive: true,
            },
            call: {
              callId: 4242,
              startedAt: startedAt.toISOString(),
              answeredAt: null,
              mine: false,
              ringingUntil: new Date(
                startedAt.getTime() + 60_000,
              ).toISOString(),
            },
          },
        },
      }),
    );

    // Any page at all: this one has nothing to do with the conversation.
    await page.goto("/consultations");
    const ringer = page.getByTestId("call-ringer");
    await expect(ringer).toContainText(lawyerName);

    const [called] = await Promise.all([
      page.waitForEvent("popup"),
      page.getByTestId("call-ringer-answer").click(),
    ]);
    await expect(called).toHaveURL(new RegExp(`/call/${conversationSlug}$`));
    // Answered: it stops taking over the screen.
    await expect(ringer).toHaveCount(0);
    await called.close();
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });
});
