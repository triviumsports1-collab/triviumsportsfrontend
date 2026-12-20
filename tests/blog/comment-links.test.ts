import { describe, expect, it } from "vitest";
import { countLinks, linkParts } from "@/lib/blog/comment-links";

describe("comment links", () => {
  it("keeps plain text as it is", () => {
    expect(linkParts("Great drill <b>for</b> juniors")).toEqual([{ text: "Great drill <b>for</b> juniors" }]);
  });

  it("links web addresses and leaves sentence marks outside", () => {
    expect(linkParts("See https://example.com/a?b=1. And www.usta.com!")).toEqual([
      { text: "See " },
      { text: "https://example.com/a?b=1", href: "https://example.com/a?b=1" },
      { text: ". And " },
      { text: "www.usta.com", href: "https://www.usta.com/" },
      { text: "!" },
    ]);
  });

  it("never links other schemes or broken addresses", () => {
    expect(linkParts("javascript:alert(1) data:text/html,x")).toEqual([{ text: "javascript:alert(1) data:text/html,x" }]);
    expect(linkParts("http://")).toEqual([{ text: "http://" }]);
    expect(linkParts('https://a.com/"onmouseover="x')[0]).toEqual({ text: "https://a.com/", href: "https://a.com/" });
  });

  it("counts links the way the API does", () => {
    expect(countLinks("one https://a.com two http://b.com three www.c.com")).toBe(3);
    expect(countLinks("no links here")).toBe(0);
  });
});
