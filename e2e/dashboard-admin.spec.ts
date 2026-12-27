import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { MENUS } from "../tests/saas/access-matrix";
import { fixtureFile, readFixture, type Persona } from "./dashboard-fixture";
import { axe, signIn } from "./helpers";

/**
 * The page search, forms, staff, security and player home. E2E_DASHBOARD_FIXTURE=... npx playwright test dashboard-admin
 * Needs freshly started data: it turns on two-step sign-in for the second super admin.
 */
const palette = (page: Page) => page.getByRole("dialog", { name: "Find a page" });
const toast = (page: Page, text: string) => expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();

/** The code an authenticator app shows for this key (RFC 6238). */
function appCode(secret: string): string {
  const bits = [...secret.replace(/\s/g, "")]
    .map((letter) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(letter).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  const offset = hash[hash.length - 1] & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

test.describe("administration and page search", () => {
  test.skip(!fixtureFile, "Needs E2E_DASHBOARD_FIXTURE");
  test.describe.configure({ timeout: 120_000 });

  const EXTRA: [Persona, string[]][] = [
    ["coach", []],
    ["clubBilling", []],
    ["ops", ["New job", "Security"]],
    ["finance", ["Security"]],
    ["blogAuthor", ["New job", "New post", "Security"]],
    ["superAdmin", ["New job", "New post", "Security"]],
  ];
  for (const [persona, extra] of EXTRA) {
    test(`${persona}: the page search has their pages and no others`, async ({ page }) => {
      const seed = readFixture();
      await signIn(page, seed[persona], seed.password);
      await page.goto("/dashboard", { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Find a page" }).click();
      const names = palette(page).getByRole("option").locator("span:first-child");
      await expect(names).toHaveText([...MENUS[persona], ...extra]);
      expect(await axe(page)).toEqual([]);
    });
  }

  test("the page search works with the keyboard alone, also on a phone", async ({ page }) => {
    const seed = readFixture();
    await page.setViewportSize({ width: 360, height: 780 });
    await signIn(page, seed.clubAdmin, seed.password);
    await page.goto(`/dashboard/club?org=${seed.southClubId}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Your account" }).focus();
    await page.keyboard.press("Control+k");
    const box = palette(page).getByRole("combobox", { name: "Find a page" });
    await expect(box).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.keyboard.type("zzz");
    await expect(palette(page).getByText("No page matches")).toBeVisible();
    expect(await axe(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(palette(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Your account" })).toBeFocused();

    await page.keyboard.press("Control+k");
    await page.keyboard.type("team");
    await expect(palette(page).getByRole("option", { selected: true })).toHaveText(/^Coaches/);
    await page.keyboard.press("ArrowUp");
    await expect(palette(page).getByRole("option", { selected: true })).toHaveText(/^People/);
    await page.keyboard.press("Enter");
    // The chosen club stays chosen.
    await expect(page).toHaveURL(new RegExp(`/dashboard/club/people\\?org=${seed.southClubId}$`));
    await expect(palette(page)).toHaveCount(0);
  });

  test("a form goes from draft to published to the next draft", async ({ page }) => {
    const seed = readFixture();
    const slug = `test-form-${Date.now().toString(36)}`;
    await signIn(page, seed.superAdmin, seed.password);
    await page.goto("/dashboard/admin/forms");
    await page.getByRole("link", { name: "New form" }).click();
    const address = page.getByLabel("Form address");
    const definition = page.getByLabel("Form definition");
    await expect(page.getByLabel("Number of courts")).toBeVisible();

    await address.fill("Not An Address");
    await definition.fill("{");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(address).toBeFocused();
    await expect(address).toHaveAttribute("aria-invalid", "true");
    await expect(definition).toHaveAttribute("aria-invalid", "true");
    expect(await axe(page)).toEqual([]);

    await address.fill(slug);
    await definition.fill(JSON.stringify({ type: "object", title: `Test ${slug}`, properties: { city: { type: "string", title: "City" } } }));
    await page.getByRole("button", { name: "Save draft" }).click();
    await toast(page, "Saved as a new draft.");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Test ${slug}`);
    await expect(address).toBeDisabled();

    await page.getByRole("button", { name: `Publish: ${slug}, version 1` }).click();
    await expect(page.getByRole("dialog")).toContainText("A published version cannot be changed.");
    // The page search does not open on top of a question.
    await page.keyboard.press("Control+k");
    await expect(palette(page)).toHaveCount(0);
    await page.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
    await toast(page, "Version 1 is published.");
    await expect(page.getByText("This version cannot be changed.")).toBeVisible();

    // Unsaved text is not lost by a link or the page search without a question first.
    await definition.fill(JSON.stringify({ type: "object", title: `Test ${slug}`, properties: { town: { type: "string", title: "Town" } } }));
    const asked: string[] = [];
    page.on("dialog", (dialog) => {
      asked.push(dialog.type());
      void dialog.dismiss();
    });
    await page.getByRole("link", { name: "All forms" }).click();
    await page.keyboard.press("Control+k");
    await page.keyboard.type("staff");
    await page.keyboard.press("Enter");
    await expect.poll(() => asked).toEqual(["confirm", "confirm"]);
    await expect(page.getByLabel("Town")).toBeVisible();

    await page.getByRole("button", { name: "Save as new draft" }).click();
    await toast(page, "Saved as a new draft.");
    await expect(page.getByText("Version 2", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "All forms" }).click();
    const rows = page.getByRole("row").filter({ hasText: slug });
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: "Published" })).toHaveCount(1);
    await expect(rows.filter({ hasText: "Draft" })).toHaveCount(1);
    expect(asked).toHaveLength(2);

    // The new version takes the place of the live one.
    await rows.filter({ hasText: "Draft" }).getByRole("link").first().click();
    await page.getByRole("button", { name: `Publish: ${slug}, version 2` }).click();
    await expect(page.getByRole("dialog")).toContainText("It replaces version 1");
    await page.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
    await toast(page, "Version 2 is published.");
  });

  test("a super admin turns on two-step sign-in, invites staff and disables an account", async ({ page }) => {
    const seed = readFixture();
    const email = `staff-${Date.now().toString(36)}@triviumsports.test`;
    await signIn(page, seed.superAdminSecond, seed.password);
    await page.goto("/dashboard/admin/staff");
    await page.getByRole("link", { name: "Set up two-step sign-in" }).click();
    await page.getByLabel("Confirm your password").fill(seed.password);
    await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
    await page.getByText("On this phone, or cannot scan?").click();
    const secret = await page.getByTestId("mfa-secret").innerText();
    await page.getByLabel("2. Enter the 6-digit code it shows").fill(appCode(secret));
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(page.getByTestId("recovery-codes").getByRole("listitem").first()).toBeVisible();
    expect(await axe(page)).toEqual([]);
    await page.getByLabel("I have saved these codes").check();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/dashboard\/ops$/);
    await page.goto("/dashboard/security");
    await expect(page.getByText(/^Since .* recovery codes left\.$/)).toBeVisible();
    expect(await axe(page)).toEqual([]);

    await page.goto("/dashboard/admin/staff");
    await page.getByRole("button", { name: "Invite staff" }).click();
    await page.getByLabel("Work email").fill(email);
    await page.getByRole("radio", { name: /^Finance/ }).check();
    await page.getByRole("button", { name: "Ask for approval" }).click();
    await expect(page.getByRole("dialog", { name: "Waiting for approval" })).toContainText("Another super admin has to approve it first");
    await page.getByRole("button", { name: "Done" }).click();
    const invitation = page.getByRole("listitem").filter({ hasText: email });
    await expect(invitation).toContainText("Waiting for approval");
    // Nobody approves their own request.
    await expect(invitation.getByRole("button", { name: /^Approve/ })).toHaveCount(0);

    const row = page.getByRole("row").filter({ hasText: seed.waitingStaff });
    // On a database with many staff the account can be on a later page.
    const next = page.getByRole("navigation", { name: "Pages of accounts" }).getByRole("link", { name: "Next" });
    let shown = 1;
    const findRow = async () => {
      while ((await row.count()) === 0 && (await next.count()) > 0) {
        await next.click();
        shown += 1;
        await expect(page).toHaveURL(new RegExp(`accounts=${shown}`));
        await page.waitForLoadState("networkidle");
      }
    };
    await findRow();
    await expect(row).toContainText("Active");
    await row.getByRole("button", { name: `Disable account: ${seed.waitingStaff}` }).click();
    const ask = page.getByRole("dialog", { name: "Disable this account?" });
    await expect(ask).toContainText("There is no button to turn it back on.");
    await ask.getByRole("button", { name: "Disable account" }).click();
    await expect(ask.getByText("Write a few words")).toBeVisible();
    expect(await axe(page)).toEqual([]);
    await ask.getByLabel("Reason").fill("Left the team");
    await ask.getByRole("button", { name: "Disable account" }).click();
    await toast(page, "Account disabled.");
    // Disabled accounts come last, so it may have moved to a later page.
    await expect(row.filter({ hasText: "Active" })).toHaveCount(0);
    await findRow();
    await expect(row).toContainText("Disabled");
    await expect(row.getByRole("button")).toHaveCount(0);
  });

  test("a player's home says there is nothing to do, and who to write to", async ({ page }) => {
    const seed = readFixture();
    await signIn(page, seed.player, seed.password);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Home");
    await expect(page.getByRole("main").getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
  });
});
