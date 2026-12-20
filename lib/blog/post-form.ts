import type { DocNode, PostInput, SeoInput } from "@/lib/blog/types";

export const EMPTY_SEO: SeoInput = {
  seoTitle: null,
  metaDescription: null,
  focusKeyword: null,
  secondaryKeywords: [],
  canonicalUrl: null,
  robotsIndex: true,
  robotsFollow: true,
  ogTitle: null,
  ogDescription: null,
  ogMediaId: null,
  ogImageAlt: null,
  twitterCard: "summary_large_image",
  twitterTitle: null,
  twitterDescription: null,
  breadcrumbTitle: null,
  schemaType: "BlogPosting",
};

export function seoOf(post: PostInput): SeoInput {
  return { ...EMPTY_SEO, ...post.seo };
}

/** Block attributes the API keeps; the editor adds others, such as column widths. */
const KEPT: Record<string, readonly string[]> = {
  heading: ["level", "id"],
  orderedList: ["start"],
  tableHeader: ["colspan", "rowspan"],
  tableCell: ["colspan", "rowspan"],
  callout: ["kind"],
  image: ["mediaId", "alt", "caption"],
  gallery: ["images"],
  faq: ["items"],
  link: ["href", "nofollow"],
};

function keep(type: string, attrs: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  const names = KEPT[type];
  if (!names || !attrs) {
    return undefined;
  }
  return Object.fromEntries(
    names.filter((name) => attrs[name] !== undefined && attrs[name] !== null).map((name) => [name, attrs[name]]),
  );
}

/** The document in the form the API stores, so the same text always compares as the same. */
export function tidy(node: DocNode): DocNode {
  if (node.type === "text") {
    const marks = node.marks?.map((mark) => {
      const attrs = keep(mark.type, mark.attrs);
      return attrs ? { type: mark.type, attrs } : { type: mark.type };
    });
    return marks?.length ? { type: "text", text: node.text, marks } : { type: "text", text: node.text };
  }
  const attrs = keep(node.type, node.attrs);
  return {
    type: node.type,
    ...(attrs && Object.keys(attrs).length > 0 ? { attrs } : {}),
    ...(node.content ? { content: node.content.map(tidy) } : {}),
  };
}

/** Ready to send: questions with an empty side are left out, because the API would refuse the whole post. */
export function readyToSend(post: PostInput): PostInput {
  return { ...post, content: post.content ? dropUnfinished(post.content) : null };
}

function dropUnfinished(doc: DocNode): DocNode {
  return {
    ...doc,
    content: doc.content?.flatMap((node) => {
      if (node.type !== "faq") {
        return [node];
      }
      const items = ((node.attrs?.items ?? []) as { question: string; answer: string }[]).filter(
        (item) => item.question.trim() && item.answer.trim(),
      );
      return items.length > 0 ? [{ ...node, attrs: { items } }] : [];
    }),
  };
}

/** Every picture a post refers to. */
export function pictureIds(post: PostInput | null | undefined): string[] {
  if (!post) {
    return [];
  }
  const ids: unknown[] = [post.featuredMediaId, post.seo?.ogMediaId];
  for (const node of post.content?.content ?? []) {
    if (node.type === "image") {
      ids.push(node.attrs?.mediaId);
    }
    if (node.type === "gallery" && Array.isArray(node.attrs?.images)) {
      ids.push(...(node.attrs.images as { mediaId?: unknown }[]).map((image) => image.mediaId));
    }
  }
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id !== ""))];
}

const FIELD_LABEL: Record<string, string> = {
  title: "Title",
  slug: "Address",
  excerpt: "Summary",
  content: "Text",
  featuredMediaId: "Featured picture",
  featuredAlt: "Featured picture description",
  authorId: "Author",
  primaryCategoryId: "Category",
  tagIds: "Tags",
  seo: "Search and sharing",
};

/** A stable text form: key order and empty values do not count as a difference. */
function canonical(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "∅";
  }
  if (Array.isArray(value)) {
    return value.length === 0 ? "∅" : `[${value.map(canonical).join(",")}]`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value)
      .filter(([key, item]) => key !== "id" && canonical(item) !== "∅")
      .sort(([a], [b]) => (a < b ? -1 : 1));
    return entries.length === 0 ? "∅" : `{${entries.map(([key, item]) => `${key}:${canonical(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** Names of the parts that differ between two versions of a post. */
export function changedParts(a: PostInput, b: PostInput): string[] {
  return Object.keys(FIELD_LABEL)
    .filter((key) => canonical(a[key as keyof PostInput]) !== canonical(b[key as keyof PostInput]))
    .map((key) => FIELD_LABEL[key]);
}

export function samePost(a: PostInput, b: PostInput): boolean {
  return changedParts(a, b).length === 0;
}
