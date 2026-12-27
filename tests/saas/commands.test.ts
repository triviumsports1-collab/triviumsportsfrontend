import { describe, expect, it } from "vitest";
import type { DetailPage, MenuGroup } from "@/lib/auth/access";
import { commandsOf, findCommands } from "@/lib/saas/commands";

const MENU: MenuGroup[] = [
  { label: null, items: [{ href: "/dashboard/ops", label: "Home" }] },
  { label: "Hiring", items: [{ href: "/dashboard/ops/jobs", label: "Jobs" }] },
  {
    label: "Billing",
    items: [
      { href: "/dashboard/finance/payment-problems", label: "Payment problems" },
      { href: "/dashboard/finance/invoices", label: "Invoices", fullLoad: true },
    ],
  },
];
const DETAILS: DetailPage[] = [
  { route: "/dashboard/ops/jobs/new", label: "New job", parent: "/dashboard/ops/jobs", quick: true },
  { route: "/dashboard/ops/clubs/[id]", label: "Club", parent: "/dashboard/ops/directory" },
  { route: "/dashboard/blog/posts/new", label: "New post", parent: "/dashboard/blog", quick: true },
];
const labels = (typed: string) => findCommands(commandsOf(MENU, DETAILS, true), typed).map((command) => command.label);

describe("page search", () => {
  it("offers the menu, pages that start something, and security", () => {
    // No club without an id, and no new post without the posts page.
    expect(labels("")).toEqual(["Home", "Jobs", "Payment problems", "Invoices", "New job", "Security"]);
    expect(commandsOf(MENU, [], false).map((command) => command.label)).not.toContain("Security");
    expect(commandsOf(MENU, [], false).find((command) => command.label === "Invoices")?.fullLoad).toBe(true);
  });

  it("finds every typed word in the name or the heading, best names first", () => {
    expect(labels("job")).toEqual(["Jobs", "New job"]);
    expect(labels("  PROB  pay ")).toEqual(["Payment problems"]);
    expect(labels("billing")).toEqual(["Payment problems", "Invoices"]);
    // "ing" is in Hiring and Billing too, but nobody looks for a heading by its end.
    expect(labels("ing")).toEqual([]);
  });
});
