import { expect, test, type Locator, type Page } from "@playwright/test";

import { adminSession, API_URL, userSession, useSession } from "./helpers";

// The floating corner group (hooks/use-floating-corner.ts): the AI
// launcher, the messages launcher and the admin's ingest progress cards
// stand in the bottom-right corner, on whatever a page has there (a
// pagination's last button). Any of them drags the whole group away; a
// press that doesn't travel still opens the launcher, the group can't
// leave the screen, and it stays where it was left after a reload.

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("not on screen");
  return box;
}

async function drag(page: Page, locator: Locator, dx: number, dy: number) {
  const box = await boxOf(locator);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 10 });
  await page.mouse.up();
}

// The backend's routes, not the pages of the same name.
function isDocumentList(url: URL) {
  return url.origin === new URL(API_URL).origin && url.pathname === "/documents";
}

function isOneDocument(url: URL) {
  return (
    url.origin === new URL(API_URL).origin && /^\/documents\/\d+$/.test(url.pathname)
  );
}

function expectNear(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThan(2);
}

test.describe("floating corner", () => {
  test("the AI launcher drags away, still opens on a press, and stays where it was left", async ({
    page,
  }) => {
    await useSession(page, adminSession());
    await page.goto("/admin/consultations");
    const launcher = page.getByTestId("chat-widget-launcher");
    await expect(launcher).toBeVisible();
    const start = await boxOf(launcher);

    await drag(page, launcher, -300, -200);
    const moved = await boxOf(launcher);
    expectNear(moved.x, start.x - 300);
    expectNear(moved.y, start.y - 200);
    // Letting go after a drag isn't a press.
    await expect(launcher).toHaveAttribute("aria-expanded", "false");

    await launcher.click();
    await expect(launcher).toHaveAttribute("aria-expanded", "true");
    await launcher.click();
    await expect(launcher).toHaveAttribute("aria-expanded", "false");

    await page.reload();
    await expect(launcher).toBeVisible();
    const reloaded = await boxOf(launcher);
    expectNear(reloaded.x, moved.x);
    expectNear(reloaded.y, moved.y);
  });

  test("the group can't be dragged off the screen", async ({ page }) => {
    await useSession(page, adminSession());
    await page.goto("/admin/consultations");
    const launcher = page.getByTestId("chat-widget-launcher");
    await expect(launcher).toBeVisible();
    const viewport = page.viewportSize()!;

    await drag(page, launcher, -5000, -5000);
    const topLeft = await boxOf(launcher);
    expectNear(topLeft.x, 8);
    expectNear(topLeft.y, 8);

    await drag(page, launcher, 5000, 5000);
    const bottomRight = await boxOf(launcher);
    expectNear(bottomRight.x + bottomRight.width, viewport.width - 8);
    expectNear(bottomRight.y + bottomRight.height, viewport.height - 8);
  });

  test("a client's two launchers move together", async ({ page }) => {
    await useSession(page, userSession());
    await page.goto("/lawyers");
    const assistant = page.getByTestId("chat-widget-launcher");
    const messages = page.getByTestId("chat-dock-launcher");
    await expect(assistant).toBeVisible();
    await expect(messages).toBeVisible();
    const assistantStart = await boxOf(assistant);
    const messagesStart = await boxOf(messages);

    // Dragged by the messages launcher this time.
    await drag(page, messages, -400, -150);
    const assistantMoved = await boxOf(assistant);
    const messagesMoved = await boxOf(messages);
    expectNear(messagesMoved.x, messagesStart.x - 400);
    expectNear(messagesMoved.y, messagesStart.y - 150);
    expectNear(assistantMoved.x, assistantStart.x - 400);
    expectNear(assistantMoved.y, assistantStart.y - 150);
    await expect(messages).toHaveAttribute("aria-expanded", "false");
  });

  test("an ingest progress card moves with the AI launcher, and drags it too", async ({
    page,
  }) => {
    await useSession(page, adminSession());
    // The documents page tracks every document it lists as processing
    // (its self-heal on reload). The first one is shown as being read, so
    // no real upload is needed.
    let processingId: number | null = null;
    await page.route(isDocumentList, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      if (body.data?.length) {
        body.data[0].ingestionStatus = "processing";
        processingId = body.data[0].id;
      }
      await route.fulfill({ response, json: body });
    });
    await page.route(isOneDocument, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      if (body.data?.id === processingId) {
        Object.assign(body.data, {
          ingestionStatus: "processing",
          totalChunks: null,
          totalPages: 10,
          processedPages: 3,
        });
      }
      await route.fulfill({ response, json: body });
    });

    const listed = page.waitForResponse((response) =>
      isDocumentList(new URL(response.url())),
    );
    await page.goto("/admin/documents");
    await listed;
    test.skip(processingId === null, "no document to show as processing");
    const launcher = page.getByTestId("chat-widget-launcher");
    const cards = page.getByTestId("document-processing-widget");
    await expect(launcher).toBeVisible();
    await expect(cards).toBeVisible();
    const launcherStart = await boxOf(launcher);
    const cardsStart = await boxOf(cards);

    await drag(page, launcher, -200, -100);
    const cardsMoved = await boxOf(cards);
    expectNear(cardsMoved.x, cardsStart.x - 200);
    expectNear(cardsMoved.y, cardsStart.y - 100);

    // And back by the card.
    await drag(page, cards, 200, 100);
    const launcherBack = await boxOf(launcher);
    expectNear(launcherBack.x, launcherStart.x);
    expectNear(launcherBack.y, launcherStart.y);
  });
});
