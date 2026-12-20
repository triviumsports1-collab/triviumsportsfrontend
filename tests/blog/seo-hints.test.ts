import { describe, expect, it } from "vitest";
import { EMPTY_SEO } from "@/lib/blog/post-form";
import { cut, effectiveSeo, guideWarnings, lengthHint, plainText, tabOf, wordCount } from "@/lib/blog/seo-hints";
import type { DocNode, PostInput } from "@/lib/blog/types";

const doc: DocNode = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Serve" }] },
    {
      type: "paragraph",
      content: [{ type: "text", text: "Toss " }, { type: "text", text: "high", marks: [{ type: "bold" }] }, { type: "text", text: "." }],
    },
    { type: "faq", attrs: { items: [{ question: "Why?", answer: "Time." }] } },
  ],
};
const post: PostInput = {
  title: "Better serves",
  slug: null,
  excerpt: null,
  content: doc,
  featuredMediaId: null,
  featuredAlt: null,
  authorId: null,
  primaryCategoryId: null,
  tagIds: [],
  seo: EMPTY_SEO,
};

describe("plain text", () => {
  it("keeps words together inside a paragraph and reads questions", () => {
    expect(plainText(doc)).toBe("Serve\nToss high.\nWhy?\nTime.");
    expect(wordCount(plainText(doc))).toBe(5);
  });
  it("counts nothing for an empty post", () => {
    expect(wordCount(plainText(null))).toBe(0);
    expect(wordCount(" - … ")).toBe(0);
  });
});

describe("fallbacks", () => {
  it("uses the post's own text", () => {
    const seo = effectiveSeo(post);
    expect(seo.title).toBe("Better serves");
    expect(seo.twitterTitle).toBe("Better serves");
    expect(seo.description).toBe("Serve Toss high. Why? Time.");
  });
  it("passes a filled field on to the networks, and ignores spaces", () => {
    const seo = effectiveSeo({ ...post, seo: { ...EMPTY_SEO, seoTitle: "Search", ogTitle: "Share", metaDescription: "  " } });
    expect([seo.title, seo.ogTitle, seo.twitterTitle]).toEqual(["Search", "Share", "Share"]);
    expect(seo.description).toBe("Serve Toss high. Why? Time.");
  });
  it("cuts at a word", () => {
    expect(cut("one two, three", 9)).toBe("one two…");
    expect(cut("short", 9)).toBe("short");
    expect(cut("abcdefghijkl", 6)).toBe("abcde…");
  });
});

it("rates lengths at the limits", () => {
  expect(lengthHint(0, 30, 60).tone).toBe("warn");
  expect(lengthHint(29, 30, 60).tone).toBe("warn");
  expect(lengthHint(30, 30, 60).tone).toBe("ok");
  expect(lengthHint(60, 30, 60).tone).toBe("ok");
  expect(lengthHint(61, 30, 60)).toEqual({ text: "61 characters, 1 too many", tone: "bad" });
});

it("warns when a keyword is already a guide's subject", () => {
  const guides = [
    { title: "How to hire a tennis coach", path: "/guides/hire", live: true },
    { title: "Tennis visas", path: "/guides/visas", live: false },
  ];
  expect(guideWarnings("hire tennis coaches", guides)).toHaveLength(0);
  expect(guideWarnings("hire a tennis coach", guides)[0].path).toBe("/guides/hire");
  expect(guideWarnings("tennis visa", guides)[0].path).toBeNull();
  expect(guideWarnings("tennis", guides)).toHaveLength(0);
});

it("finds the tab of a problem", () => {
  expect(["seo.ogTitle", "content", "title", "slug"].map(tabOf)).toEqual(["seo", "content", "content", "settings"]);
});
