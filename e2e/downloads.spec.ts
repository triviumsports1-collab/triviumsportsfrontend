import { expect, test } from "@playwright/test";
import { standInTurnstile } from "./helpers";

const GUIDE = "/guides/tennis-pro-job-description";

test("the job description guide offers files that exist, and the files stay out of search results", async ({ page, request }) => {
  await page.goto(GUIDE);
  const files = page.locator('main a[href^="/downloads/"]');
  await expect(files).toHaveCount(5);
  for (const link of await files.all()) {
    const answer = await request.get((await link.getAttribute("href")) ?? "");
    expect(answer.status()).toBe(200);
    expect(answer.headers()["content-type"]).toContain("wordprocessingml");
    expect(answer.headers()["x-robots-tag"]).toBe("noindex");
    expect((await answer.body()).subarray(0, 2).toString()).toBe("PK");
  }
  const started = page.waitForEvent("download");
  await files.first().click();
  expect((await started).suggestedFilename()).toBe("tennis-professional-job-description.docx");
});

test("a club can ask for help with only an email address", async ({ page }) => {
  await standInTurnstile(page);
  let sent: { payload?: Record<string, string> } = {};
  await page.route("**/api/v1/forms/contact/submissions", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 201, contentType: "application/json", body: '{"id":"test"}' });
  });
  await page.goto(GUIDE);
  const form = page.locator("main form");
  await form.getByRole("button", { name: "Contact me about hiring" }).click();
  await expect(form.getByLabel("E-mail")).toHaveAccessibleDescription("This question needs an answer.");
  await form.getByLabel("E-mail").fill("director@triviumsports.test");
  await form.getByRole("button", { name: "Contact me about hiring" }).click();
  await expect(page.getByText("Message sent.")).toBeVisible();
  // The API refuses a contact message without these.
  expect(sent.payload).toEqual({ email: "director@triviumsports.test", audience: "club", message: expect.stringContaining("templates page") });
});
