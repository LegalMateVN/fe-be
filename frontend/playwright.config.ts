import { defineConfig, devices } from "@playwright/test";

// End-to-end tests against an already running stack (backend + frontend +
// databases, e.g. `docker compose up -d` in ../backend) — they create real
// accounts and clean them up afterwards. Point them at other ports with
// E2E_BASE_URL / E2E_API_URL (see e2e/helpers.ts).
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  // The specs share the seeded admin account and platform settings, so they
  // run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3001",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // A fake microphone that answers without a permission prompt, so
        // the chat's voice recorder can be driven (consultation-chat).
        launchOptions: {
          args: [
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
          ],
        },
      },
    },
  ],
});
