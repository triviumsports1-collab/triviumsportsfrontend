import { describe, expect, it } from "vitest";
import { lookUp } from "@/lib/blog/moved";
import { fitTitle, listMetadata } from "@/lib/blog/metadata";
import { isSlug, pageOf, pagePath, parseArchive } from "@/lib/blog/public-paths";

describe("addresses", () => {
  it("accepts one form of each", () => {
    expect(["better-serve", "a1"].every(isSlug)).toBe(true);
    expect(["", "-a", "a--b", "A", "a_b", "a/b", "%2e", "a".repeat(101)].some(isSlug)).toBe(false);
    expect(["1", "20"].map(pageOf)).toEqual([1, 20]);
    expect([undefined, "0", "02", "-1", "1.5", "x", "999999"].map(pageOf)).toEqual(Array(7).fill(null));
    expect([pagePath("/blog", 1), pagePath("/blog", 2)]).toEqual(["/blog", "/blog/page/2"]);
  });
  it("splits category addresses", () => {
    expect(parseArchive(["coaching"], 2)).toEqual({ slugs: ["coaching"], page: 1 });
    expect(parseArchive(["coaching", "serve", "page", "3"], 2)).toEqual({ slugs: ["coaching", "serve"], page: 3 });
    for (const wrong of [["page", "2"], ["a", "page"], ["a", "page", "x"], ["a", "page", "2", "b"], ["a", "b", "c"], ["A"]]) {
      expect(parseArchive(wrong, 2), wrong.join("/")).toBeNull();
    }
    expect(parseArchive(["a", "b"], 1)).toBeNull();
  });
});

it("finds old addresses, and nothing that only looks like one", () => {
  const list = { redirects: { "/blog/old": "/blog/new" }, gone: ["/blog/removed"] };
  expect(lookUp(list, "/blog/old/")).toBe("/blog/new");
  expect(lookUp(list, "/blog/removed")).toBe("gone");
  // Never off the blog, even if the list were wrong.
  const bad = { redirects: { "/blog/a": "//evil.example/x", "/blog/b": "https://evil.example", "/blog/c": "/blog/ok\\x" }, gone: [] };
  for (const path of ["/blog/a", "/blog/b", "/blog/c"]) expect(lookUp(bad, path)).toBeNull();
  expect(lookUp(list, "/blog/new")).toBeNull();
  expect(lookUp(list, "constructor")).toBeNull();
});

it("keeps titles within 60 characters", () => {
  expect(fitTitle("Short", " | Trivium Sports")).toBe("Short | Trivium Sports");
  expect(fitTitle("x".repeat(50), " | Trivium Sports")).toBe("x".repeat(50));
  const title = listMetadata({ title: "x".repeat(60), description: "d", path: "/blog/page/12", number: 12, index: true }).title;
  expect(title).toEqual({ absolute: `${"x".repeat(51)}, page 12` });
});
