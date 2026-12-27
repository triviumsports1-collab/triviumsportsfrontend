import { expect, test } from "@playwright/test";
import { fixtureFile, readFixture } from "./dashboard-fixture";
import { signIn, signOut } from "./helpers";

/**
 * Hours from a coach's draft to the club's approval, on the dashboard test server. It fills in whichever form the API
 * offers: start and end times, or days and minutes while timed entries are off (trivium.time.timed-entries.enabled).
 */
const dayFrom = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

test("a coach submits hours, the club approves them, and the coach sees it", async ({ page }) => {
  test.skip(!fixtureFile, "Needs E2E_DASHBOARD_FIXTURE");
  test.setTimeout(60_000);
  const seed = readFixture();
  await signIn(page, seed.coach, seed.password);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Hours" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Hours" })).toBeVisible();

  const minutes = page.getByLabel("Minutes worked");
  const byHand = page.getByText("Add hours by hand");
  await expect(minutes.or(byHand)).toBeVisible();
  const legacy = await minutes.isVisible();
  const day = dayFrom(legacy ? 0 : 1);
  if (legacy) {
    await page.getByLabel("Club", { exact: true }).selectOption({ label: seed.northClub });
    await page.getByLabel("First day").fill(day);
    await page.getByLabel("Last day").fill(day);
    await minutes.fill("90");
    await expect(page.getByText("That is 1 h 30 min.")).toBeVisible();
  } else {
    await byHand.click();
    // The first club with a venue is chosen already.
    await page.getByLabel("Date", { exact: true }).fill(day);
    await page.getByLabel("Start time").fill("18:00");
    await page.getByLabel("End time").fill("19:30");
  }
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Saved as a draft.")).toBeVisible();

  const words = legacy ? "1 h 30 min" : "6:00 PM – 7:30 PM";
  const entry = page.locator("#my-hours ~ ul > li").filter({ hasText: words });
  await entry.getByRole("button", { name: /^Submit/ }).click();
  await expect(page.getByText("Submitted. Your club reviews it next.")).toBeVisible();
  await expect(entry).toContainText("Waiting for the club");
  await signOut(page);

  await signIn(page, seed.clubAdmin, seed.password);
  await page.goto(`/dashboard/club/timesheets?org=${seed.northClubId}&from=${day}&to=${day}`);
  const review = page.locator("#main li").filter({ hasText: words }).filter({ has: page.getByRole("button", { name: "Send back" }) });
  const checked = review.getByLabel("I have checked the flags on this entry");
  await expect(review).toBeVisible();
  if (await checked.isVisible()) await checked.check();
  await review.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.locator("#main li").filter({ hasText: words }).first()).toContainText("Approved");
  await signOut(page);

  await signIn(page, seed.coach, seed.password);
  await page.goto("/dashboard/coach/timesheets?view=approved");
  await expect(entry).toContainText("Approved");
});
