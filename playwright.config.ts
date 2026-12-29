import { defineConfig, devices } from "@playwright/test";

// Tests must never reach Google Analytics, also not when the site was built with a measurement ID.
const BLOCK_ANALYTICS = ["*.googletagmanager.com", "*.google-analytics.com", "*.analytics.google.com"]
  .map((host) => `MAP ${host} ~NOTFOUND`)
  .join(", ");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? (process.env.CI ? "http://127.0.0.1:3001" : "http://localhost:3000"),
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    launchOptions: { args: [`--host-resolver-rules=${BLOCK_ANALYTICS}`] },
  },
  webServer: process.env.CI
    ? {
        command: "npx next start -p 3001",
        url: "http://127.0.0.1:3001",
        reuseExistingServer: false,
        timeout: 120_000,
        env: {
          API_BASE_URL: process.env.API_BASE_URL ?? "http://127.0.0.1:8080",
          NEXT_PUBLIC_GA_MEASUREMENT_ID: "",
        },
      }
    : undefined,
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(process.env.CI ? {} : { channel: "chrome" as const }),
      },
    },
  ],
});
