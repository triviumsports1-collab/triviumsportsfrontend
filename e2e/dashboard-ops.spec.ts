import { expect, test, type Page } from "@playwright/test";
import { fixtureFile, readFixture, type DashboardFixture } from "./dashboard-fixture";
import { axe, signIn } from "./helpers";

/**
 * A Trivium operations day, on the local dashboard test server (docs/runbooks.md, "Dashboard browser tests"). Start
 * the server again first: the tests expect untouched data.
 */
const attention = (page: Page) => page.getByRole("region", { name: "Needs your attention" });
const isoDay = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

test.describe("operations", () => {
  test.skip(!fixtureFile, "Needs E2E_DASHBOARD_FIXTURE");
  test.describe.configure({ mode: "serial", timeout: 90_000 });
  let seed: DashboardFixture;

  test.beforeAll(() => {
    seed = readFixture();
  });

  test.beforeEach(async ({ page }) => {
    await signIn(page, seed.ops, seed.password);
  });

  test("home says what waits for Trivium and leads there", async ({ page }) => {
    await page.goto("/dashboard/ops");
    await expect(attention(page).getByText(/hours entr(y|ies) needs? Trivium/)).toBeVisible();
    await expect(attention(page).getByText(/new leads/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Active placements/ })).toHaveAttribute("href", "/dashboard/ops/placements");
    await attention(page).getByRole("link", { name: "Review hours" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Hours review" })).toBeVisible();
  });

  test("a question moves an entry from Trivium to the club, and can be taken back", async ({ page }) => {
    await page.goto("/dashboard/ops/time");
    const entry = page.getByRole("listitem").filter({ hasText: "Send back" }).filter({ hasText: seed.northClub });
    await entry.getByRole("button", { name: "Send back" }).click();
    await entry.getByLabel("What is the question about?").selectOption("NO_SHIFT");
    await entry.getByLabel(/^Your question/).fill("Was the coach asked to come in that day?");
    await entry.getByRole("button", { name: "Send back" }).last().click();
    await expect(page.getByRole("status").filter({ hasText: "Sent back." })).toBeVisible();

    await page.getByRole("navigation", { name: "Which hours" }).getByRole("link", { name: /Waiting for an answer/ }).click();
    const asked = page.getByRole("listitem").filter({ hasText: "Was the coach asked to come in that day?" }).first();
    await expect(asked).toBeVisible();
    await asked.getByRole("button", { name: "Take back" }).click();
    await asked.getByLabel(/^Reason/).fill("The club confirmed it by phone.");
    await asked.getByRole("button", { name: "Take back" }).last().click();
    await expect(page.getByText("No open questions")).toBeVisible();
  });

  test("hiring counts, finds and pages through every applicant", async ({ page }) => {
    const stamp = seed.northClub.split(" ").pop();
    await page.goto(`/dashboard/ops/hiring?q=${encodeURIComponent(`Head coach ${stamp}`)}`);
    await expect(page.getByText("61 applicants match")).toBeVisible();
    // The column holds the newest twenty and leads to the rest.
    await page.getByRole("link", { name: "Show all 56" }).click();
    await expect(page.getByText("1–25 of 56")).toBeVisible();
    await page.getByRole("navigation", { name: "Pages of applicants" }).getByRole("link", { name: "Next" }).click();
    await expect(page.getByText("26–50 of 56")).toBeVisible();
    await page.reload();
    await expect(page.getByText("26–50 of 56")).toBeVisible();

    // Number 55 is past the newest fifty, which is all the page used to look through.
    await page.getByRole("searchbox", { name: "Search" }).fill(`Applicant 55 ${stamp}`);
    await expect(page.getByText("1 applicant matches")).toBeVisible();
    await page.getByLabel(/^Stage for Applicant 55/).selectOption("INTERVIEW");
    await expect(page.getByRole("status").filter({ hasText: `Applicant 55 ${stamp} moved to Interview.` })).toBeVisible();
    await page.reload();
    await expect(page.getByText("No applicants match")).toBeVisible();
  });

  test("an applicant's card keeps the keyboard inside and gives it back", async ({ page }) => {
    await page.goto(`/dashboard/ops/hiring?q=Applicant 01 ${seed.northClub.split(" ").pop()}`);
    const card = page.getByRole("button", { name: /Applicant 01/ });
    await card.click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByText("Not given").first()).toBeVisible();
    for (let step = 0; step < 12; step++) await page.keyboard.press("Tab");
    expect(await drawer.evaluate((panel) => panel.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(card).toBeFocused();
  });

  test("leads have pages, and a lead's status can be changed", async ({ page }) => {
    await page.goto("/dashboard/ops/leads?audience=PLAYER");
    await expect(page.getByRole("heading", { level: 1, name: "Players" })).toBeVisible();
    await page.getByRole("navigation", { name: "Pages of leads" }).getByRole("link", { name: "Next" }).click();
    await expect(page.getByText(/^26–/)).toBeVisible();

    await page.goto(`/dashboard/ops/leads?leadId=${seed.leadId}`);
    const lead = page.getByRole("region", { name: /Lee Lead/ });
    await expect(lead.getByText("Professional experience")).toBeVisible();
    await lead.getByLabel("Status").selectOption("CLOSED");
    await expect(page.getByRole("region", { name: "Leads" }).getByRole("row", { name: new RegExp(`Lee Lead ${seed.northClub.split(" ").pop()}`) }).getByText("Closed")).toBeVisible();
    await lead.getByRole("link", { name: "Close" }).click();
    await expect(lead).toBeHidden();
  });

  test("a lead that cannot be read is marked, and the others stay visible", async ({ page }) => {
    await page.goto(`/dashboard/ops/leads?audience=PLAYER&leadId=${seed.unreadableLeadId}`);
    const lead = page.getByRole("region", { name: "Unreadable lead" });
    await expect(lead).toContainText("cannot be read. Nothing was deleted.");
    await expect(lead).toContainText(seed.unreadableLeadId);
    await expect(lead.getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Leads" }).getByRole("row", { name: /Jordan Serve/ }).first()).toBeVisible();
    await lead.getByLabel("Status").selectOption("REVIEWING");
    await expect(page.getByRole("region", { name: "Leads" }).getByRole("row", { name: /Cannot be read.*Reviewing/ }).first()).toBeVisible();
    expect(await axe(page)).toEqual([]);
  });

  test("a job can be saved unpublished, and publishing says what it does", async ({ page }) => {
    const title = `Summer coach ${Date.now()}`;
    await page.goto("/dashboard/ops/jobs/new");
    await page.getByLabel("Club", { exact: true }).selectOption(seed.northClubId);
    await page.getByLabel("Job title").fill(title);
    await page.getByLabel("Description").fill("Lead the summer camps.");
    await page.getByRole("button", { name: "Save without publishing" }).click();
    const row = page.getByRole("row", { name: new RegExp(title) });
    await expect(row.getByText("Unpublished", { exact: true })).toBeVisible();
    await row.getByRole("button", { name: `Publish: ${title}` }).click();
    await expect(page.getByRole("dialog").getByText("Anyone can read it")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
    await expect(row.getByText("Published", { exact: true })).toBeVisible();
  });

  test("the directory finds a club, and the club lists its coaches", async ({ page }) => {
    await page.goto("/dashboard/ops/directory");
    await page.getByRole("searchbox", { name: "Search" }).fill(seed.northClub);
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("link", { name: seed.northClub }).click();
    await expect(page.getByRole("heading", { level: 1, name: seed.northClub })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Coaches placed now (1)" })).toBeVisible();
  });

  test("work authorization that runs out soon comes first", async ({ page }) => {
    await page.goto("/dashboard/ops/compliance?show=due");
    const row = page.getByRole("row").filter({ hasText: seed.coach });
    await expect(row.getByText(/Expires in 4\d days/)).toBeVisible();
    await expect(row.getByText("OPT (work after study)")).toBeVisible();
  });

  test("ending a placement asks for the day and the reason first", async ({ page }) => {
    await page.goto(`/dashboard/ops/placements?org=${seed.southClubId}`);
    await page.getByRole("button", { name: /^End placement/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Go back" }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole("button", { name: /^End placement/ }).click();
    await dialog.getByLabel("Last working day").fill(isoDay(30));
    await dialog.getByLabel("Reason").fill("Season is over");
    await dialog.getByRole("button", { name: "End placement" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Placement ends on" })).toBeVisible();
  });
});
