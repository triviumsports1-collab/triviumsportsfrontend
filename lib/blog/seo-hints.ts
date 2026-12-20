import type { DocNode, Issue, PostInput } from "@/lib/blog/types";

/**
 * Live hints while someone types. The API decides what blocks publishing (PublishGate.java); the limits and
 * fallbacks here repeat SeoFallbacks.java so the previews match what readers will get.
 */
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;

export type Guide = { title: string; path: string; live: boolean };

export type SeoText = {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  twitterTitle: string;
  twitterDescription: string;
};

function first(...values: (string | null | undefined)[]): string {
  return values.find((value) => value?.trim())?.trim() ?? "";
}

/** Cuts at the end of a word and marks the cut. */
export function cut(value: string, max: number): string {
  const text = value.trim();
  if (text.length <= max) {
    return text;
  }
  const space = text.lastIndexOf(" ", max - 1);
  return `${text.slice(0, space > max / 2 ? space : max - 1).replace(/[\s,;:.-]+$/, "")}…`;
}

/** What a reader reads, block by block. */
export function plainText(node: DocNode | null | undefined): string {
  if (!node) {
    return "";
  }
  if (node.type === "text") {
    return node.text ?? "";
  }
  if (node.type === "hardBreak") {
    return " ";
  }
  if (node.type === "faq" && Array.isArray(node.attrs?.items)) {
    return (node.attrs.items as { question?: string; answer?: string }[])
      .flatMap((item) => [item.question ?? "", item.answer ?? ""])
      .join("\n");
  }
  const inline = node.type === "paragraph" || node.type === "heading";
  return (node.content ?? [])
    .map(plainText)
    .filter((text) => inline || text.trim())
    .join(inline ? "" : "\n");
}

export function wordCount(text: string): number {
  return text.split(/[\s\p{Z}]+/u).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

export function effectiveSeo(post: PostInput): SeoText {
  const seo = post.seo;
  const title = first(seo?.seoTitle, post.title);
  const description = first(
    seo?.metaDescription,
    cut(first(post.excerpt, plainText(post.content).replace(/\s+/g, " ")), DESCRIPTION_MAX),
  );
  const ogTitle = first(seo?.ogTitle, title);
  const ogDescription = first(seo?.ogDescription, description);
  return {
    title,
    description,
    ogTitle,
    ogDescription,
    twitterTitle: first(seo?.twitterTitle, ogTitle),
    twitterDescription: first(seo?.twitterDescription, ogDescription),
  };
}

export function lengthHint(length: number, min: number, max: number): { text: string; tone: "ok" | "warn" | "bad" } {
  if (length === 0) {
    return { text: `${min} to ${max} characters work best`, tone: "warn" };
  }
  if (length > max) {
    return { text: `${length} characters, ${length - max} too many`, tone: "bad" };
  }
  return length < min
    ? { text: `${length} characters. ${min} to ${max} work best`, tone: "warn" }
    : { text: `${length} of ${max} characters`, tone: "ok" };
}

const SMALL_WORDS = new Set(["a", "an", "and", "at", "for", "from", "how", "in", "of", "on", "or", "the", "to", "what", "with", "your"]);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && !SMALL_WORDS.has(word))
    .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word));
}

/** The guides live in the website's code, so the API cannot compare a post's keyword with them. */
export function guideWarnings(keyword: string | null | undefined, guides: readonly Guide[]): Issue[] {
  const wanted = [...new Set(words(keyword ?? ""))];
  if (wanted.length < 2) {
    return [];
  }
  return guides
    .filter((guide) => {
      const title = new Set(words(guide.title));
      return wanted.every((word) => title.has(word));
    })
    .map((guide) => ({
      field: "seo.focusKeyword",
      message: guide.live
        ? `The guide "${guide.title}" is already about this. The two pages would compete in search`
        : `The planned guide "${guide.title}" is also about this. The two pages would compete in search`,
      path: guide.live ? guide.path : null,
    }));
}

/** Which tab of the editor a problem is on. */
export function tabOf(field: string): "content" | "seo" | "settings" {
  if (field.startsWith("seo.")) {
    return "seo";
  }
  return field === "title" || field === "content" ? "content" : "settings";
}
