import { defineConfig, devices } from "@playwright/test";

// Takes the screenshots of the user guide (/guide), not a test suite: see
// guide-capture/README.md. Needs the local stack with the demo data.
export default defineConfig({
  testDir: "./guide-capture",
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3001",
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    // A fake microphone and camera that answer without a prompt, for the
    // call window of the call step.
    launchOptions: {
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    },
  },
});
