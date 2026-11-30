import { mkdirSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

// useSession is a test helper, not a React hook: renamed for the hooks lint rule.
import { deleteUserByEmail, STRONG_PASSWORD, useSession as signIn, type Session } from "../e2e/helpers";
import { loadScenario, type Scenario } from "./scenario";

// The screenshots of the user guide (/guide), one per step, saved as
// public/guide/web/<topic>-<step>.jpg. Each marks the places the step's
// sentence numbers with a red box and the same number. Run it against the
// local stack with the demo data: see guide-capture/README.md.

const OUT = join(__dirname, "..", "public", "guide", "web");
const VIEWPORT = { width: 1280, height: 900 };

let scenario: Scenario;

const CITED_QUESTION = "Tội đầu cơ bị phạt như thế nào theo Bộ luật Hình sự?";
const CITED_TITLE = /đầu cơ/i;


// One topic failing should not stop the others: each test is a topic.
test.setTimeout(180_000);

test.beforeAll(async ({ request }) => {
  test.setTimeout(240_000);
  mkdirSync(OUT, { recursive: true });
  scenario = await loadScenario(request);
});

async function pageAs(browser: Browser, session?: Session): Promise<Page> {
  const context = await browser.newContext({ viewport: VIEWPORT, locale: "vi-VN" });
  const page = await context.newPage();
  // The site's language is Vietnamese unless the visitor picked another.
  await page.addInitScript(() => {
    window.localStorage.setItem("locale-storage", JSON.stringify({ state: { locale: "vi" }, version: 0 }));
  });
  if (session) await signIn(page, session);
  return page;
}

// A place to box: one element, or several boxed together.
type Mark = Locator | Locator[];

// Boxes each mark in red with its number, takes the shot, removes the
// boxes. A mark that isn't visible fails the run: the step's sentence would
// point at nothing. The page is scrolled to the first mark.
async function shoot(
  page: Page,
  name: string,
  marks: Mark[] = [],
  { height = VIEWPORT.height }: { height?: number } = {},
): Promise<void> {
  if (height !== VIEWPORT.height) await page.setViewportSize({ ...VIEWPORT, height });
  for (const mark of marks) {
    for (const locator of [mark].flat()) await expect(locator).toBeVisible();
  }
  if (marks.length > 0) {
    await [marks[0]].flat()[0].evaluate((node) => node.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
  }
  // The floating chat and AI bubbles would sit on top of what a step
  // points at; they are part of every page, not of the step.
  await page.evaluate(() => {
    for (const label of ["Hỏi Trợ lý AI", "Mở hộp tin nhắn"]) {
      document.querySelectorAll<HTMLElement>(`button[aria-label="${label}"]`).forEach((button) => {
        button.style.visibility = "hidden";
      });
    }
    // Nor is the dev server's "N" badge (next dev).
    document.querySelectorAll<HTMLElement>("nextjs-portal").forEach((node) => {
      node.style.visibility = "hidden";
    });
  });
  const boxes = [];
  for (const mark of marks) {
    const parts = [];
    for (const locator of [mark].flat()) {
      const box = await locator.boundingBox();
      if (!box) throw new Error(`${name}: a mark has no box`);
      parts.push(box);
    }
    const left = Math.min(...parts.map((box) => box.x));
    const top = Math.min(...parts.map((box) => box.y));
    const right = Math.max(...parts.map((box) => box.x + box.width));
    const bottom = Math.max(...parts.map((box) => box.y + box.height));
    boxes.push({ x: left, y: top, width: right - left, height: bottom - top });
  }
  await page.evaluate((list) => {
    list.forEach((box, index) => {
      const pad = 5;
      const frame = document.createElement("div");
      frame.dataset.guideMark = "";
      Object.assign(frame.style, {
        position: "fixed",
        left: `${box.x - pad}px`,
        top: `${box.y - pad}px`,
        width: `${box.width + pad * 2}px`,
        height: `${box.height + pad * 2}px`,
        border: "3px solid #dc2626",
        borderRadius: "10px",
        boxShadow: "0 0 0 4px rgba(220, 38, 38, 0.18)",
        zIndex: "2147483646",
        pointerEvents: "none",
      });
      const badge = document.createElement("div");
      badge.dataset.guideMark = "";
      badge.textContent = String(index + 1);
      Object.assign(badge.style, {
        position: "fixed",
        left: `${Math.max(2, box.x - pad - 13)}px`,
        top: `${Math.max(2, box.y - pad - 13)}px`,
        width: "26px",
        height: "26px",
        borderRadius: "999px",
        background: "#dc2626",
        color: "white",
        font: "700 14px/26px system-ui, sans-serif",
        textAlign: "center",
        boxShadow: "0 1px 4px rgba(0,0,0,.35)",
        zIndex: "2147483647",
        pointerEvents: "none",
      });
      document.body.append(frame, badge);
    });
  }, boxes);
  await page.screenshot({ path: join(OUT, `${name}.jpg`), type: "jpeg", quality: 82 });
  await page.evaluate(() => document.querySelectorAll("[data-guide-mark]").forEach((node) => node.remove()));
  if (height !== VIEWPORT.height) await page.setViewportSize(VIEWPORT);
}

async function settle(page: Page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(1500);
}

test("account", async ({ browser, request }) => {
  const page = await pageAs(browser);
  await page.goto("/register");
  await settle(page);
  // A throwaway account: the real sign-up shows the "check your email" step.
  const email = `guide-capture-${Date.now()}@example.com`;
  await page.getByPlaceholder("Nguyễn Văn A").fill("Nguyễn Văn An");
  await page.getByPlaceholder("ban@example.com").fill("nguyenvanan@gmail.com");
  await page.getByPlaceholder("0912345678").fill("0912345678");
  await page.locator('input[type="date"]').fill("1990-05-15");
  await page.getByPlaceholder("Tối thiểu 8 ký tự").fill(STRONG_PASSWORD);
  await page.getByPlaceholder("Nhập lại mật khẩu").fill(STRONG_PASSWORD);
  await page.getByRole("checkbox").check();
  await shoot(page, "account-1", [
    [page.getByText("Họ và tên", { exact: true }), page.getByPlaceholder("Nhập lại mật khẩu")],
    page.getByRole("checkbox"),
    page.getByRole("button", { name: "Đăng ký", exact: true }),
    page.getByRole("button", { name: "Tiếp tục với Google" }),
  ], { height: 1100 });
  await page.getByPlaceholder("ban@example.com").fill(email);
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  // Keycloak makes the account and sends the mail: slow on a cold start.
  await expect(page.getByText("Kiểm tra email của bạn")).toBeVisible({ timeout: 20_000 });
  await settle(page);
  await page.evaluate((address) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.textContent?.includes(address)) {
        node.textContent = node.textContent.replace(address, "nguyenvanan@gmail.com");
      }
    }
  }, email);
  await shoot(page, "account-2", [page.getByRole("button", { name: /Gửi lại/ })]);
  await deleteUserByEmail(request, scenario.admin, email);

  await page.goto("/login");
  await settle(page);
  await shoot(page, "account-3", [
    page.locator("form").first(),
    page.getByRole("link", { name: "Quên mật khẩu" }),
    page.getByRole("button", { name: "Tiếp tục với Google" }),
  ]);
  await page.context().close();

  // How the account signs in: the demo client has a password and no Google.
  const client = await pageAs(browser, scenario.client);
  await client.goto("/profile");
  await settle(client);
  await shoot(client, "account-4", [client.getByTestId("google-section")], { height: 1250 });
  await client.context().close();
});

test("assistant", async ({ browser }) => {
  test.setTimeout(240_000);
  const page = await pageAs(browser, scenario.client);
  await page.goto("/assistant");
  await settle(page);
  await shoot(page, "assistant-1", [
    page.getByRole("banner").getByRole("button", { name: "Trợ lý AI" }),
    page.getByPlaceholder("Hỏi tôi bất cứ điều gì..."),
    page.getByRole("button", { name: "Đính kèm" }),
  ]);
  // An answer that cites a document of the store (the Penal Code, which the
  // demo store has). The demo chats have none, so the first run asks once;
  // later runs open that conversation again.
  const sidebar = page.getByRole("complementary");
  const asked = sidebar.getByRole("button", { name: CITED_TITLE }).first();
  if (await asked.isVisible()) {
    await asked.click();
  } else {
    await page.getByPlaceholder("Hỏi tôi bất cứ điều gì...").fill(CITED_QUESTION);
    await page.keyboard.press("Enter");
  }
  const citation = page.locator("main button[title]").filter({ hasText: /^\d+$/ }).first();
  await expect(citation).toBeVisible({ timeout: 150_000 });
  await settle(page);
  const sessions = sidebar.getByRole("button").filter({ hasNotText: /Cuộc trò chuyện mới|Đóng danh sách/ });
  await shoot(page, "assistant-2", [citation, [sessions.first(), sessions.last()]]);
  await page.getByRole("button", { name: "Sao chép" }).last().locator("xpath=../..").hover();
  await shoot(page, "assistant-3", [
    [page.getByRole("button", { name: "Sao chép" }).last(), page.getByRole("button", { name: "Tuỳ chọn khác" }).last()],
  ]);
  await page.context().close();
});

test("topup", async ({ browser }) => {
  const page = await pageAs(browser, scenario.client);
  await page.goto("/wallet");
  await settle(page);
  await shoot(page, "topup-1", [page.getByRole("link", { name: "Nạp tiền" }).first()]);
  await page.goto("/wallet/topup");
  await settle(page);
  await shoot(page, "topup-2", [
    page.getByText("Phương thức", { exact: true }).locator("xpath=.."),
    page.getByText("Số tiền", { exact: true }).locator("xpath=.."),
    page.getByRole("button", { name: "Tiếp tục thanh toán" }),
  ]);
  await page.goto("/wallet");
  await settle(page);
  await shoot(page, "topup-3", [
    page.getByTestId("wallet-summary"),
    page.getByRole("heading", { name: "Lịch sử giao dịch" }),
  ]);
  await page.context().close();
});

test("find-lawyer and instant", async ({ browser }) => {
  const page = await pageAs(browser, scenario.client);
  await page.goto("/lawyers");
  await settle(page);
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "LS. Nguyễn Minh Tuấn" }) });
  await shoot(page, "find-lawyer-1", [
    [page.getByPlaceholder("Tìm theo tên luật sư..."), page.getByRole("button", { name: "Sẵn sàng tư vấn ngay" })],
    card,
  ]);
  await shoot(page, "instant-1", [page.getByRole("button", { name: "Sẵn sàng tư vấn ngay" })]);
  await page.goto(`/lawyers/${scenario.lawyerSlug}`);
  await settle(page);
  await shoot(page, "find-lawyer-2", [
    page.getByRole("heading", { name: "Dịch vụ tư vấn & chi phí" }).locator("xpath=.."),
  ]);
  await page.getByRole("button", { name: "Đặt lịch tư vấn" }).first().click();
  await settle(page);
  await page.getByRole("button", { name: "Tư vấn ngay", exact: true }).click();
  await settle(page);
  await shoot(page, "instant-2", [page.getByRole("button", { name: "Tư vấn ngay", exact: true })]);
  await page.context().close();
});

test("booking", async ({ browser }) => {
  const page = await pageAs(browser, scenario.client);
  await page.goto(`/lawyers/${scenario.lawyerSlug}`);
  await settle(page);
  await page.getByRole("button", { name: "Đặt lịch tư vấn" }).first().click();
  await settle(page);
  await page.getByRole("button", { name: "Đặt lịch hẹn", exact: true }).click();
  await page.getByRole("button", { name: /^\d{2}:\d{2}$/ }).first().click();
  await page.locator("textarea").last().fill("Tôi cần tư vấn về tranh chấp ranh giới đất với nhà bên cạnh.");
  await shoot(page, "booking-1", [
    page.getByRole("button", { name: "Đặt lịch hẹn", exact: true }),
    page.getByRole("radiogroup").first(),
    [
      page.getByRole("button", { name: /^(Thứ \d|CN) \d{2}\/\d{2}$/ }).first(),
      page.getByRole("button", { name: /^\d{2}:\d{2}$/ }).last(),
    ],
    page.locator("textarea").last(),
  ], { height: 1350 });
  await page.getByRole("button", { name: "Gửi yêu cầu đặt lịch" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await settle(page);
  await shoot(page, "booking-2", [dialog.getByRole("button", { name: /Xác nhận/ })]);
  await page.keyboard.press("Escape");
  await page.goto("/consultations");
  await settle(page);
  await shoot(page, "booking-3", [page.getByRole("tab", { name: "Sắp tới" })]);
  await page.context().close();
});

test("during", async ({ browser }) => {
  const page = await pageAs(browser, scenario.client);
  await page.goto("/consultations");
  await settle(page);
  await page.getByRole("tab", { name: "Đang diễn ra" }).click();
  await settle(page);
  await shoot(page, "during-1", [page.getByRole("tab", { name: "Đang diễn ra" })]);
  await page.goto(`/consultations/${scenario.inProgress}`);
  await settle(page);
  // The lawyer has not written in the consultation's time yet: the
  // absence card the step mentions is up.
  await shoot(page, "during-2", [page.getByTestId("open-chat"), page.getByTestId("lawyer-absence")]);
  await page.goto(`/messages/${scenario.conversationSlug}`);
  await settle(page);
  await shoot(page, "during-3", [page.getByTestId("chat-input").locator("xpath=../..")]);
  // A call: the buttons, then the call's own window ringing the lawyer
  // (a real Agora call, hung up right after the shot).
  await shoot(page, "during-4", [[page.getByTestId("call-start"), page.getByTestId("call-start-video")]]);
  const [call] = await Promise.all([page.waitForEvent("popup"), page.getByTestId("call-start").click()]);
  // The size lib/call-window.ts opens it at (a popup here gets the page's).
  await call.setViewportSize({ width: 960, height: 640 });
  await expect(call.getByTestId("call-mute")).toBeEnabled({ timeout: 30_000 });
  await call.waitForTimeout(1500);
  await shoot(call, "during-5", [
    call.getByTestId("call-window-status").first(),
    [call.getByTestId("call-mute"), call.getByTestId("call-camera")],
    call.getByTestId("call-hangup"),
  ]);
  await call.getByTestId("call-hangup").click();
  await call.close().catch(() => undefined);
  await page.context().close();
});

test("after", async ({ browser }) => {
  const page = await pageAs(browser, scenario.client);
  await page.goto(`/consultations/${scenario.completed}`);
  await settle(page);
  await shoot(page, "after-1", [page.getByTestId("consultation-outcome")]);
  await shoot(page, "after-2", [page.getByTestId("invoice-section")]);
  await page.goto(`/invoices/lookup?code=${scenario.invoiceCode}`);
  await settle(page);
  await shoot(page, "after-3", [page.getByTestId("invoice-summary")]);
  await page.goto(`/consultations/${scenario.completed}`);
  await settle(page);
  await shoot(page, "after-4", [
    page.getByTestId("review-section"),
    page.getByRole("button", { name: "Khiếu nại, yêu cầu hoàn tiền" }),
  ]);
  await page.context().close();
});

test("withdraw", async ({ browser }) => {
  const page = await pageAs(browser, scenario.client);
  await page.goto("/wallet");
  await settle(page);
  await shoot(page, "withdraw-1", [page.getByRole("link", { name: "Rút tiền" }).first()]);
  await page.goto("/wallet/withdraw");
  await settle(page);
  await shoot(page, "withdraw-2", [
    page.getByRole("heading", { name: "Tài khoản nhận tiền" }).locator("xpath=.."),
    [page.getByRole("textbox", { name: "Số tiền rút" }), page.getByRole("button", { name: "1.000.000 ₫" })],
  ]);
  await page.context().close();
});

test("lawyer-signup", async ({ browser }) => {
  const guest = await pageAs(browser);
  await guest.goto("/lawyer/register");
  await settle(guest);
  await shoot(guest, "lawyer-signup-1", [
    [guest.getByText("Họ và tên", { exact: true }), guest.getByPlaceholder("Nhập lại mật khẩu")],
    guest.getByRole("checkbox"),
  ]);
  await guest.context().close();
  const page = await pageAs(browser, scenario.lawyer);
  await page.goto("/lawyer/profile");
  await settle(page);
  await shoot(page, "lawyer-signup-2", [
    page.getByRole("link", { name: "Hồ sơ hành nghề" }).first(),
    page.locator("main form").first(),
  ]);
  await shoot(page, "lawyer-signup-3", [
    page.getByRole("heading", { name: "Giấy tờ hành nghề" }).locator("xpath=../.."),
  ]);
  // An approved profile changes only through an update request. One a
  // tester left open would hide the button: withdrawn first.
  const update = page.getByTestId("credential-update-section");
  if (await update.getByRole("button", { name: "Hủy yêu cầu" }).isVisible()) {
    await update.getByRole("button", { name: "Hủy yêu cầu" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Hủy yêu cầu" }).click();
    await expect(update.getByRole("button", { name: "Tạo yêu cầu cập nhật" })).toBeVisible();
  }
  await shoot(page, "lawyer-signup-4", [
    page.getByTestId("credential-update-section").getByRole("button", { name: "Tạo yêu cầu cập nhật" }),
  ]);
  await page.context().close();
});

test("lawyer-services", async ({ browser }) => {
  const page = await pageAs(browser, scenario.lawyer);
  await page.goto("/lawyer/services");
  await settle(page);
  await shoot(page, "lawyer-services-1", [page.getByRole("button", { name: "Thêm dịch vụ" })]);
  await page.goto("/lawyer/schedule");
  await settle(page);
  await shoot(page, "lawyer-services-2", [
    // The calendar's block: its heading, all seven columns and the hint.
    page.getByText("Chọn ngày", { exact: true }).locator("xpath=../.."),
    [page.getByRole("combobox", { name: "Từ" }), page.getByRole("button", { name: "Mở khung giờ", exact: true })],
  ], { height: 1250 });
  await page.context().close();
});

test("lawyer-consultations", async ({ browser }) => {
  const page = await pageAs(browser, scenario.lawyer);
  await page.goto("/lawyer/consultations");
  await settle(page);
  await shoot(page, "lawyer-consultations-1", [page.getByRole("tablist"), page.getByRole("switch").first()]);
  await page.goto(`/lawyer/consultations/${scenario.requested}`);
  await settle(page);
  await shoot(page, "lawyer-consultations-2", [
    [page.getByRole("button", { name: "Nhận" }).first(), page.getByRole("button", { name: "Từ chối" }).first()],
  ]);
  await page.goto(`/lawyer/consultations/${scenario.inProgress}`);
  await settle(page);
  await shoot(page, "lawyer-consultations-3", [page.getByRole("button", { name: "Gửi kết quả tư vấn" })]);
  await page.context().close();
});

test("lawyer-earnings", async ({ browser }) => {
  const page = await pageAs(browser, scenario.lawyer);
  await page.goto("/lawyer/earnings");
  await settle(page);
  await shoot(page, "lawyer-earnings-1", [
    page.getByTestId("earnings-summary"),
    [page.getByRole("tablist"), page.getByRole("main").getByRole("listitem").first()],
  ]);
  await page.goto("/lawyer/withdraw");
  await settle(page);
  await shoot(page, "lawyer-earnings-2", [
    [page.getByRole("textbox", { name: "Số tiền rút" }), page.getByRole("button", { name: "Gửi yêu cầu rút tiền" })],
  ]);
  await page.context().close();
});

// A real model call: the answer to the first suggestion, with its links.
test("lawyer-assistant", async ({ browser }) => {
  test.setTimeout(240_000);
  const page = await pageAs(browser, scenario.lawyer);
  await page.goto("/lawyer/consultations");
  await settle(page);
  await shoot(page, "lawyer-assistant-1", [page.getByRole("link", { name: "Trợ lý AI" }).first()]);
  await page.goto("/lawyer/assistant");
  await settle(page);
  const firstQuestion = page.getByRole("button", { name: "Hôm nay tôi có lịch nào?" });
  await shoot(page, "lawyer-assistant-2", [
    [firstQuestion, page.getByRole("button", { name: "Khách nào quay lại nhiều nhất?" })],
    page.locator("main textarea").first(),
  ]);
  await firstQuestion.click();
  const links = page.getByTestId("answer-links").last();
  await expect(links).toBeVisible({ timeout: 150_000 });
  // Done streaming: the stop button has turned back into "send".
  await expect(page.locator('main button[type="submit"]').last()).toBeVisible({ timeout: 60_000 });
  await settle(page);
  await shoot(page, "lawyer-assistant-3", [links]);
  await page.context().close();
});
