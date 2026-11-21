import { defineConfig, devices } from "@playwright/test";

// The built app is served by "vp preview", which proxies /api to API_PORT. Tests mock /api unless E2E_LIVE_API=1
// (see e2e/fixtures.ts), so CI needs neither the API nor the simulation data.
const previewPort = Number(process.env.PREVIEW_PORT ?? 4180);
const baseURL = `http://127.0.0.1:${previewPort}`;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    locale: "cs-CZ",
    // Not Europe/Prague on purpose: the display must not depend on the viewer's clock.
    timezoneId: "America/New_York",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } },
    },
    {
      name: "phone",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: `vp build && vp preview --host 127.0.0.1 --port ${previewPort} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
