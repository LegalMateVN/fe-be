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
    const conversationSlug: string = (await detail.json()).data
      .conversationSlug;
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

  // Whether a call can be placed depends on the deployment's Agora keys, so
  // the room is checked against what the backend says rather than against
  // one assumed setup: with Agora the button is there, without it the room
  // says so instead of offering a button that could only fail.
  test("offers a call, or says calling is off — whichever is true here", async ({
    page,
  }) => {
    await useSession(page, client);
    // The consultation points at the thread; the room (and its call
    // strip) lives in the messenger now.
    await page.goto(`/consultations/${slug}`);
    await page.getByTestId("open-chat").click();
    await expect(page.getByTestId("chat-panel")).toBeVisible();

    if (canCall) {
      await expect(page.getByTestId("call-start")).toBeVisible();
      await expect(page.getByTestId("call-unavailable")).toHaveCount(0);
    } else {
      await expect(page.getByTestId("call-unavailable")).toBeVisible();
      await expect(page.getByTestId("call-start")).toHaveCount(0);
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

  test("offers the call button once calling is available", async ({ page }) => {
    await useSession(page, client);
    await page.route(
      `${API_URL}/conversations/*`,
      patchRoom({ canCall: true, callBlockedReason: null }),
    );
    await page.goto(`/consultations/${slug}`);
    await page.getByTestId("open-chat").click();
    await expect(page.getByTestId("call-start")).toBeVisible();
    await expect(page.getByTestId("call-unavailable")).toHaveCount(0);
  });

  test("shows a call coming in from the other side", async ({ page }) => {
    await useSession(page, client);
    const startedAt = new Date();
    await page.route(
      `${API_URL}/conversations/*`,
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
});
