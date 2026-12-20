import "server-only";
import { notFound, permanentRedirect } from "next/navigation";
import { resolveSpringBase } from "@/lib/api/spring-base";
import type { PageResponse } from "@/lib/api/types";
import { isSlug } from "@/lib/blog/public-paths";
import type { Archive, GalleryItem, PostCard, PublicComments, PublicPost } from "@/lib/blog/types";

/**
 * What visitors read. Pages are kept until the API asks for a refresh by tag (CacheTags.java), and for an hour at
 * most. If the API is down this throws, so a kept page stays up and is never replaced by "not found".
 */
const ONE_HOUR = 3600;
export const PAGE_SIZE = 12;

/** Off: every blog page answers 404 and nothing is asked from the API. A change needs a new deployment. */
export const blogOpen = process.env.BLOG_PUBLIC_ENABLED === "true";
export const galleryOpen = process.env.GALLERY_PUBLIC_ENABLED === "true";

async function read<T>(path: string, tags: string[]): Promise<T> {
  const response = await fetch(`${resolveSpringBase()}/api/v1${path}`, { next: { revalidate: ONE_HOUR, tags } });
  if (response.ok) {
    return (await response.json()) as T;
  }
  if (response.status === 404 || response.status === 410) {
    const body = (await response.json().catch(() => null)) as { redirectTo?: unknown } | null;
    const target = body?.redirectTo;
    if (typeof target === "string" && target.startsWith("/blog")) {
      permanentRedirect(target);
    }
    notFound();
  }
  throw new Error(`Blog API answered ${response.status}`);
}

/** Call first on every blog page. */
export function requireOpen(open: boolean): void {
  if (!open) {
    notFound();
  }
}

export function listPosts(page: number, filter: { category?: string; tag?: string; author?: string } = {}) {
  const [kind, slug] = Object.entries(filter)[0] ?? [];
  const query = new URLSearchParams({ ...filter, page: String(page - 1), size: String(PAGE_SIZE) });
  return read<PageResponse<PostCard>>(`/blog/posts?${query}`, ["blog:list", ...(kind ? [`blog:${kind}:${slug}`] : [])]);
}

export function getPost(slug: string): Promise<PublicPost> {
  if (!isSlug(slug)) {
    notFound();
  }
  return read<PublicPost>(`/blog/posts/${slug}`, [`blog:post:${slug}`, "blog:posts"]);
}

/** Approved comments only. The API answers `open: false` while comments are switched off. */
export const getComments = (slug: string) =>
  read<PublicComments>(`/blog/posts/${slug}/comments`, [`blog:comments:${slug}`, `blog:post:${slug}`, "blog:posts"]);

export const relatedPosts = (slug: string) =>
  read<PostCard[]>(`/blog/posts/${slug}/related`, [`blog:post:${slug}`, "blog:posts", "blog:list"]);

/** Top-level categories that have posts. */
export const categoryList = () => read<Archive[]>("/blog/categories", ["blog:list"]);

const FOLDER = { category: "categories", tag: "tags", author: "authors" } as const;
export type ArchiveKind = keyof typeof FOLDER;

export const getArchive = (kind: ArchiveKind, slug: string) =>
  read<Archive>(`/blog/${FOLDER[kind]}/${slug}`, ["blog:list", `blog:${kind}:${slug}`]);

export const galleryPictures = () => read<Omit<GalleryItem, "id" | "mediaId">[]>("/gallery", ["gallery"]);

export type SearchResult = { found: PageResponse<PostCard> | null; problem: string | null };

/** @param visitor the visitor's address, so the API's limit counts people and not this server */
export async function searchPosts(q: string, page: number, visitor: string): Promise<SearchResult> {
  const response = await fetch(`${resolveSpringBase()}/api/v1/blog/search?${new URLSearchParams({ q, page: String(page - 1) })}`, {
    cache: "no-store",
    headers: visitor ? { "X-Forwarded-For": visitor, "X-Real-IP": visitor } : {},
  });
  if (response.ok) {
    return { found: (await response.json()) as PageResponse<PostCard>, problem: null };
  }
  if (response.status === 404) {
    notFound();
  }
  if (response.status === 422) {
    return { found: null, problem: "Search for 2 to 80 characters." };
  }
  if (response.status === 429) {
    return { found: null, problem: "Too many searches. Wait a minute and try again." };
  }
  throw new Error(`Blog API answered ${response.status}`);
}
