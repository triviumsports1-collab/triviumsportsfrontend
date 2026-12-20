import { describe, expect, it } from "vitest";
import { BLOG_TIME_ZONE, dateTime, localNow, zoneLabel } from "@/lib/blog/format";
import { isAllowedLink, isOwnPage, normalizeLink } from "@/lib/blog/links";
import { moved } from "@/lib/blog/order";

describe("Arizona time", () => {
  it("is seven hours behind UTC in winter and in summer", () => {
    expect(localNow(BLOG_TIME_ZONE, new Date("2026-01-15T20:30:00Z"))).toBe("2026-01-15T13:30");
    expect(localNow(BLOG_TIME_ZONE, new Date("2026-07-15T20:30:00Z"))).toBe("2026-07-15T13:30");
    expect(localNow(BLOG_TIME_ZONE, new Date("2026-07-15T06:50:00Z"), 15)).toBe("2026-07-15T00:05");
    expect(dateTime("2026-07-15T06:30:00Z", BLOG_TIME_ZONE)).toMatch(/Jul 14, 2026.*11:30\sPM/);
    expect(zoneLabel(BLOG_TIME_ZONE)).toBe("Arizona time");
  });
});

describe("links", () => {
  it.each([
    ["https://www.triviumsports.com/clubs?x=1", "/clubs?x=1"],
    ["https://triviumsports.com", "/"],
    ["https://triviumsports.com.evil.test/a", "https://triviumsports.com.evil.test/a"],
    ["http://example.org", "https://example.org"],
    ["example.org/a", "https://example.org/a"],
    ["a@example.org", "mailto:a@example.org"],
    ["#serve", "#serve"],
  ])("tidies %s", (typed, expected) => {
    expect(normalizeLink(typed)).toBe(expected);
    expect(isAllowedLink(expected)).toBe(true);
  });
  it.each(["javascript:alert(1)", "//evil.test", "data:text/html,x", "/a\\b", "java\nscript:x", "", "#", "http://example.org"])(
    "refuses %j",
    (href) => expect(isAllowedLink(href)).toBe(false),
  );
  it("knows this site's pages", () => {
    expect([isOwnPage("/clubs"), isOwnPage("#a"), isOwnPage("https://example.org")]).toEqual([true, true, false]);
  });
});

it("moves one item and ignores impossible moves", () => {
  const ids = ["a", "b", "c"];
  expect(moved(ids, "c", 0)).toEqual(["c", "a", "b"]);
  expect(moved(ids, "a", 1)).toEqual(["b", "a", "c"]);
  expect(moved(ids, "a", 3)).toBe(ids);
  expect(moved(ids, "x", 0)).toBe(ids);
});
