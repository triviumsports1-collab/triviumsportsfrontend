import { expect, test } from "@playwright/test";

test("a test run never contacts Google Analytics", async ({ page }) => {
  const google: string[] = [];
  const problems: string[] = [];
  page.on("request", (request) => {
    if (/googletagmanager|google-analytics|analytics\.google/.test(request.url())) google.push(request.url());
  });
  page.on("console", (message) => {
    if (/hydrat/i.test(message.text())) problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  for (const path of ["/", "/login"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => "dataLayer" in window)).toBe(false);
  }
  expect(google).toEqual([]);
  expect(problems).toEqual([]);
});
