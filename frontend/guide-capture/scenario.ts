import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { APIRequestContext } from "@playwright/test";

import { startConsultationAt } from "../e2e/db";
import { ADMIN, API_URL, apiLogin, type Session } from "../e2e/helpers";

// The demo accounts the screenshots show (seed:demo, password Demo@123).
export const DEMO_PASSWORD = "Demo@123";
export const CLIENT_EMAIL = "client01@demo.legalmate.vn";
export const LAWYER_EMAIL = "nguyen.minh.tuan@demo.legalmate.vn";

export interface Scenario {
  admin: Session;
  client: Session;
  lawyer: Session;
  lawyerSlug: string;
  // Consultations between the two, one per state the guide shows.
  completed: string;
  inProgress: string;
  requested: string;
  confirmed: string;
  // The completed one's invoice and the pair's chat thread.
  invoiceCode: string;
  conversationSlug: string;
}

const PROBLEMS = [
  "Tôi muốn hỏi thủ tục sang tên sổ đỏ khi mua nhà đất của người khác.",
  "Hàng xóm xây tường lấn sang đất nhà tôi khoảng 30 cm, tôi nên làm gì?",
  "Tôi cần tư vấn về hợp đồng đặt cọc mua đất bị bên bán huỷ ngang.",
  "Bố mẹ tôi mất không để lại di chúc, chia thừa kế nhà đất thế nào?",
];

const EXCHANGE = [
  "Chào luật sư, tôi đã gửi kèm ảnh sổ đỏ và hợp đồng đặt cọc ở phần mô tả.",
  "Chào anh, tôi đã xem. Anh cho tôi hỏi thêm: bên bán huỷ cọc bằng văn bản hay chỉ nói miệng?",
  "Họ chỉ nhắn tin qua Zalo thôi ạ.",
];

const OUTCOME = {
  summary:
    "Đã xem giấy chứng nhận quyền sử dụng đất và hợp đồng mua bán khách cung cấp; hai bên đã ký hợp đồng công chứng.",
  legalBasis: "Điều 45 Luật Đất đai 2024; Điều 502 Bộ luật Dân sự 2015.",
  recommendations:
    "Nộp hồ sơ đăng ký biến động tại Văn phòng đăng ký đất đai trong 30 ngày kể từ ngày ký hợp đồng.",
};

async function firstThatFits(tries: (() => Promise<void>)[]): Promise<void> {
  let last: unknown;
  for (const attempt of tries) {
    try {
      return await attempt();
    } catch (error) {
      last = error;
    }
  }
  throw last;
}

const auth = (session: Session) => ({ Authorization: `Bearer ${session.token}` });

async function data<T>(response: Awaited<ReturnType<APIRequestContext["get"]>>): Promise<T> {
  if (!response.ok()) {
    throw new Error(`${response.url()} → ${response.status()}: ${await response.text()}`);
  }
  return ((await response.json()) as { data: T }).data;
}

// Books the demo client with the demo lawyer and moves the bookings to the
// states the guide's pages show. Each run adds four consultations to the
// demo data (on the first free day), which is what a real account
// accumulates anyway.
export async function buildScenario(request: APIRequestContext): Promise<Scenario> {
  const admin = await apiLogin(request, ADMIN.email, ADMIN.password);
  const client = await apiLogin(request, CLIENT_EMAIL, DEMO_PASSWORD);
  const lawyer = await apiLogin(request, LAWYER_EMAIL, DEMO_PASSWORD);

  await request.post(`${API_URL}/admin/wallets/users/${client.user.id}/adjustments`, {
    headers: auth(admin),
    data: { amount: 3_000_000, note: "Nạp tiền để chụp ảnh hướng dẫn sử dụng" },
  });

  // A bank account to withdraw to on each side, as real users add one.
  for (const [session, number, holder] of [
    [client, "0071000123456", "NGUYEN VAN AN"],
    [lawyer, "0071000654321", "NGUYEN MINH TUAN"],
  ] as const) {
    const banks = await data<unknown[]>(await request.get(`${API_URL}/bank-accounts`, { headers: auth(session) }));
    if (banks.length === 0) {
      await data(
        await request.post(`${API_URL}/bank-accounts`, {
          headers: auth(session),
          data: { bankCode: "VCB", bankName: "Vietcombank", accountNumber: number, accountHolderName: holder, isDefault: true },
        }),
      );
    }
  }

  const services = await data<{
    services: { id: number; durationMinutes: number; allowsCall: boolean; allowScheduled: boolean; isActive: boolean }[];
  }>(await request.get(`${API_URL}/lawyers/me/services`, { headers: auth(lawyer) }));
  // One with calls, so the running consultation's call buttons work (the
  // call step).
  const bookable = services.services.filter((item) => item.allowScheduled && item.isActive);
  const service = bookable.find((item) => item.allowsCall) ?? bookable[0];
  if (!service) throw new Error("The demo lawyer has no bookable service");
  const step = Math.ceil(service.durationMinutes / 30) * 30;

  const lawyers = await data<{ slug: string; name: string }[]>(
    await request.get(`${API_URL}/lawyers`, { params: { search: "Nguyễn Minh Tuấn", limit: 5 } }),
  );
  const lawyerSlug = lawyers.find((item) => item.name === "Nguyễn Minh Tuấn")!.slug;

  // What an earlier run left open is closed first, so runs don't pile up
  // live consultations: bookings cancelled (refunded), running ones
  // completed.
  for (const tab of ["upcoming", "in_progress"]) {
    const open = await data<{ slug: string; lawyer: { slug: string } }[]>(
      await request.get(`${API_URL}/consultations`, { headers: auth(client), params: { tab, limit: 50 } }),
    );
    for (const item of open) {
      if (item.lawyer.slug !== lawyerSlug) continue;
      const detail = await data<{ problemDescription: string }>(
        await request.get(`${API_URL}/consultations/${item.slug}`, { headers: auth(client) }),
      );
      if (!PROBLEMS.includes(detail.problemDescription)) continue;
      if (tab === "upcoming") {
        await request.post(`${API_URL}/consultations/${item.slug}/cancel`, { headers: auth(client), data: {} });
      } else {
        await request.post(`${API_URL}/lawyer/consultations/${item.slug}/summary`, {
          headers: auth(lawyer),
          data: OUTCOME,
        });
      }
    }
  }

  // Four bookings back to back on the first day both are free.
  const problems = PROBLEMS;
  let slugs: string[] | null = null;
  for (let offset = 3; offset <= 12 && !slugs; offset++) {
    const day = new Date();
    day.setDate(day.getDate() + offset);
    const at = (minutes: number) =>
      new Date(day.getFullYear(), day.getMonth(), day.getDate(), 8, minutes);
    await request.post(`${API_URL}/lawyers/me/availabilities`, {
      headers: auth(lawyer),
      data: { windows: [{ startAt: at(0).toISOString(), endAt: at(step * 4).toISOString() }] },
    });
    const booked: string[] = [];
    for (const [index, problem] of problems.entries()) {
      const response = await request.post(`${API_URL}/consultations`, {
        headers: auth(client),
        data: { serviceId: service.id, startAt: at(step * index).toISOString(), problemDescription: problem },
      });
      if (!response.ok()) break;
      booked.push(((await response.json()) as { data: { slug: string } }).data.slug);
    }
    if (booked.length === problems.length) slugs = booked;
    else {
      // Free what this day did book before trying the next one.
      for (const slug of booked) {
        await request.post(`${API_URL}/consultations/${slug}/cancel`, { headers: auth(client), data: {} });
      }
    }
  }
  if (!slugs) throw new Error("No free day for the four bookings");
  const [completed, inProgress, requested, confirmed] = slugs;

  for (const slug of [completed, inProgress, confirmed]) {
    await data(await request.post(`${API_URL}/lawyer/consultations/${slug}/accept`, { headers: auth(lawyer) }));
  }
  // Live consultations of one lawyer can't overlap, and the lawyer may have
  // one running (a real client's): each is moved to the first time that
  // fits. The completed one went on earlier today; the running one is on
  // now if possible.
  await firstThatFits([3, 5, 7, 9].map((hours) => () => startConsultationAt(completed, hours * 60, 30)));
  await data(
    await request.post(`${API_URL}/lawyer/consultations/${completed}/summary`, {
      headers: auth(lawyer),
      data: OUTCOME,
    }),
  );
  await firstThatFits([
    () => startConsultationAt(inProgress, 5, 60),
    // Else one that ran earlier today and still awaits its outcome.
    ...[60, 120, 240].map((minutes) => () => startConsultationAt(inProgress, minutes, 30)),
  ]);

  const detail = await data<{ conversationSlug: string; invoices: { lookupCode: string; status: string }[] }>(
    await request.get(`${API_URL}/consultations/${completed}`, { headers: auth(client) }),
  );
  const invoiceCode = detail.invoices.find((invoice) => invoice.status === "issued")!.lookupCode;

  // A short exchange in the thread, so the chat screenshot has something.
  const say = (session: Session, content: string) =>
    request.post(`${API_URL}/conversations/${detail.conversationSlug}/messages`, {
      headers: auth(session),
      data: { content, clientMessageId: randomUUID() },
    });
  // The pair keeps one thread across consultations: said once only.
  const recent = await data<unknown>(
    await request.get(`${API_URL}/conversations/${detail.conversationSlug}/messages`, { headers: auth(client) }),
  );
  if (!JSON.stringify(recent).includes(EXCHANGE[0])) {
    await say(client, EXCHANGE[0]);
    await say(lawyer, EXCHANGE[1]);
    await say(client, EXCHANGE[2]);
  }

  return {
    admin,
    client,
    lawyer,
    lawyerSlug,
    completed,
    inProgress,
    requested,
    confirmed,
    invoiceCode,
    conversationSlug: detail.conversationSlug,
  };
}

const CACHE = join(__dirname, ".scenario.json");

// The scenario of the last run, kept on disk (git-ignored) so a retried
// topic, or a run for one topic only, reuses its consultations instead of
// booking four more. GUIDE_NEW_SCENARIO=1 builds a fresh one.
export async function loadScenario(request: APIRequestContext): Promise<Scenario> {
  if (process.env.GUIDE_NEW_SCENARIO !== "1" && existsSync(CACHE)) {
    const saved = JSON.parse(readFileSync(CACHE, "utf8")) as Omit<Scenario, "admin" | "client" | "lawyer">;
    return {
      ...saved,
      admin: await apiLogin(request, ADMIN.email, ADMIN.password),
      client: await apiLogin(request, CLIENT_EMAIL, DEMO_PASSWORD),
      lawyer: await apiLogin(request, LAWYER_EMAIL, DEMO_PASSWORD),
    };
  }
  const scenario = await buildScenario(request);
  // The sessions are signed in again next time, not saved.
  writeFileSync(CACHE, JSON.stringify(scenario, (key, value) => (["admin", "client", "lawyer"].includes(key) ? undefined : value), 2));
  return scenario;
}
