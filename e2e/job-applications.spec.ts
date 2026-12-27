import { expect, test, type Page } from "@playwright/test";
import { jobsBoardPublic } from "../lib/site";
import { fixtureFile, readFixture } from "./dashboard-fixture";

type Job = { id: string; slug: string };

/**
 * Applying for a job from an address the API does not allow. E2E_DASHBOARD_FIXTURE=... npx playwright test job-applications
 * The API allows only port 3000 by default, so a site on another port is such an address.
 */
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");

test.describe("job applications", () => {
  test.skip(!fixtureFile, "Set E2E_DASHBOARD_FIXTURE to the file DashboardE2eServer writes.");

  // A job of its own: the hiring test counts the applicants of the seeded one.
  let job: Job;
  test.beforeAll(async ({ playwright, baseURL }) => {
    const { ops, password, southClubId } = readFixture();
    const staff = await playwright.request.newContext({ baseURL });
    expect((await staff.post("/api/session/login", { data: { email: ops, password } })).ok()).toBe(true);
    const created = await staff.post("/api/v1/jobs", {
      data: { organizationId: southClubId, title: `Evening coach ${Date.now()}`, description: "Lead evening tennis.", roleType: "COACH_STAFF", published: true },
    });
    expect(created.status()).toBe(201);
    job = (await created.json()) as Job;
    await staff.dispose();
  });

  test("all three steps work from an address the API does not allow", async ({ request }) => {
    const headers = { Origin: "https://not-allowed.example" };
    const ticket = await request.post(`/api/v1/jobs/${job.id}/apply/uploads`, { headers, data: { contentType: "application/pdf" } });
    expect(ticket.status()).toBe(200);
    const { objectId, uploadUrl } = (await ticket.json()) as { objectId: string; uploadUrl: string };
    const query = new URL(uploadUrl).searchParams;
    query.set("id", objectId);
    const file = { headers: { ...headers, "Content-Type": "application/pdf" }, data: PDF };
    expect((await request.put(`/api/jobs/resume?${query}`, file)).status()).toBe(204);
    query.set("sig", "AAAA");
    expect((await request.put(`/api/jobs/resume?${query}`, file)).status()).toBe(401);

    const application = {
      headers,
      data: {
        firstName: "Casey",
        lastName: "Backhand",
        email: `casey-${Date.now()}@triviumsports.test`,
        phone: "+14045550123",
        coverLetter: "I can start in March.",
        resumeObjectId: objectId,
      },
    };
    expect((await request.post(`/api/v1/jobs/${job.id}/apply`, application)).status()).toBe(201);
    expect((await request.post(`/api/v1/jobs/${job.id}/apply`, application)).status()).toBe(409);
  });

  async function fillIn(page: Page, resume: Buffer) {
    await page.goto(`/jobs/${job.slug}/apply`);
    await page.getByLabel("First name").fill("Robin");
    await page.getByLabel("Last name").fill("Volley");
    await page.getByLabel("Email").fill(`robin-${Date.now()}@triviumsports.test`);
    await page.getByLabel("Phone").fill("+14045550124");
    await page.getByLabel("Cover letter").fill("I coach juniors and adults.");
    await page.getByLabel("Resume").setInputFiles({ name: "resume.pdf", mimeType: "application/pdf", buffer: resume });
    await page.getByRole("button", { name: "Submit application" }).click();
  }

  test("a visitor applies with the form", async ({ page }) => {
    test.skip(!jobsBoardPublic, "The job pages are closed (jobsBoardPublic in lib/site.ts).");
    await fillIn(page, PDF);
    await expect(page.getByText(/has your application/)).toBeVisible();
  });

  test("a large resume that cannot be uploaded asks for a smaller one", async ({ page }) => {
    test.skip(!jobsBoardPublic, "The job pages are closed (jobsBoardPublic in lib/site.ts).");
    await fillIn(page, Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024, " ")]));
    await expect(page.getByLabel("Resume")).toHaveAccessibleDescription("We could not upload this file. Please try one under 4 MB.");
    // The same form can be sent again with a smaller file.
    await page.getByLabel("Resume").setInputFiles({ name: "small.pdf", mimeType: "application/pdf", buffer: PDF });
    await page.getByRole("button", { name: "Submit application" }).click();
    await expect(page.getByText(/has your application/)).toBeVisible();
  });
});
