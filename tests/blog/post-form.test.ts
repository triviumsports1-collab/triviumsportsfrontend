import { describe, expect, it } from "vitest";
import { changedParts, EMPTY_SEO, pictureIds, readyToSend, samePost, tidy } from "@/lib/blog/post-form";
import type { DocNode, PostInput } from "@/lib/blog/types";

function post(patch: Partial<PostInput> = {}): PostInput {
  return {
    title: "Title",
    slug: "title",
    excerpt: null,
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }] },
    featuredMediaId: null,
    featuredAlt: null,
    authorId: null,
    primaryCategoryId: null,
    tagIds: [],
    seo: EMPTY_SEO,
    ...patch,
  };
}

describe("comparing versions", () => {
  it("does not count empty values, order of keys or heading ids", () => {
    const heading = (id: string): DocNode => ({ type: "doc", content: [{ type: "heading", attrs: { id, level: 2 } }] });
    expect(samePost(post({ excerpt: "" }), post({ excerpt: null, tagIds: null }))).toBe(true);
    expect(samePost(post({ content: heading("a") }), post({ content: heading("b") }))).toBe(true);
  });
  it("names what changed", () => {
    expect(changedParts(post(), post({ title: "Other", tagIds: ["1"] }))).toEqual(["Title", "Tags"]);
    expect(samePost(post({ tagIds: ["1", "2"] }), post({ tagIds: ["2", "1"] }))).toBe(false);
  });
});

it("removes what the API does not store", () => {
  const raw: DocNode = {
    type: "doc",
    content: [
      { type: "tableCell", attrs: { colspan: 2, rowspan: 1, colwidth: [100] }, content: [] },
      { type: "paragraph", attrs: { textAlign: null }, content: [{ type: "text", text: "x", marks: [] }] },
      { type: "paragraph", content: [{ type: "text", text: "y", marks: [{ type: "link", attrs: { href: "/a", target: "_blank", nofollow: null } }] }] },
    ],
  };
  expect(tidy(raw)).toEqual({
    type: "doc",
    content: [
      { type: "tableCell", attrs: { colspan: 2, rowspan: 1 }, content: [] },
      { type: "paragraph", content: [{ type: "text", text: "x" }] },
      { type: "paragraph", content: [{ type: "text", text: "y", marks: [{ type: "link", attrs: { href: "/a" } }] }] },
    ],
  });
});

it("leaves out unfinished questions only", () => {
  const faq = (items: { question: string; answer: string }[]): DocNode => ({ type: "faq", attrs: { items } });
  const full = { question: "Q", answer: "A" };
  const content: DocNode = { type: "doc", content: [faq([full, { question: "Q2", answer: " " }]), faq([{ question: "", answer: "" }])] };
  expect(readyToSend(post({ content })).content?.content).toEqual([faq([full])]);
  expect(readyToSend(post({ content: null })).content).toBeNull();
});

it("finds every picture once", () => {
  const content: DocNode = {
    type: "doc",
    content: [
      { type: "image", attrs: { mediaId: "a" } },
      { type: "gallery", attrs: { images: [{ mediaId: "b" }, { mediaId: "a" }] } },
    ],
  };
  expect(pictureIds(post({ content, featuredMediaId: "c", seo: { ...EMPTY_SEO, ogMediaId: "b" } }))).toEqual(["c", "b", "a"]);
  expect(pictureIds(null)).toEqual([]);
});
