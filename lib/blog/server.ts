import { redirect } from "next/navigation";
import { readJson, requireMe, springFetch } from "@/lib/api/server";
import type { Me, PageResponse } from "@/lib/api/types";
import { homeForRole } from "@/lib/auth/roles";
import { pictureIds } from "@/lib/blog/post-form";
import type { Category, MediaItem, Post, Tag } from "@/lib/blog/types";

/** Who a blog screen is for. Display only: the API checks again on every call. */
export type BlogNeed = "blogWrite" | "blogEdit" | "blogModerate" | "blogAdmin";

/** Lets the person in when they have any one of `needs`. */
export async function requireBlog(...needs: [BlogNeed, ...BlogNeed[]]): Promise<Me> {
  const me = await requireMe();
  if (me.mfaPending) {
    redirect("/dashboard/security");
  }
  if (!needs.some((need) => me.features?.[need] === true)) {
    redirect(
      me.features?.blogWrite ? "/dashboard/blog" : me.features?.blogModerate ? "/dashboard/blog/comments" : homeForRole(me.role),
    );
  }
  return me;
}

export async function blogGet<T>(path: string): Promise<T> {
  return readJson<T>(await springFetch(`/api/v1/admin/blog${path}`));
}

/** Pictures by id, for screens that only store the id. */
export async function picturesById(ids: (string | null | undefined)[]): Promise<MediaItem[]> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const found: MediaItem[] = [];
  for (let start = 0; start < wanted.length; start += 100) {
    const page = await readJson<PageResponse<MediaItem>>(
      await springFetch(`/api/v1/admin/media?ids=${wanted.slice(start, start + 100).join(",")}`),
    );
    found.push(...page.content);
  }
  return found;
}

/** A post with every picture that it, or this person's unsaved version of it, uses. */
export async function loadPost(id: string): Promise<{ post: Post; pictures: MediaItem[] }> {
  const post = await blogGet<Post>(`/posts/${encodeURIComponent(id)}`);
  const known = new Set(post.media.map((item) => item.id));
  const more = await picturesById(pictureIds(post.autosave?.post).filter((ref) => !known.has(ref)));
  return { post, pictures: [...post.media, ...more] };
}

/** All tags by name, up to a number no blog should reach. */
export async function allTags(): Promise<{ id: string; label: string }[]> {
  const tags: { id: string; label: string }[] = [];
  for (let page = 0; page < 20; page++) {
    const part = await blogGet<PageResponse<Tag>>(`/tags?size=50&page=${page}`);
    tags.push(...part.content.map((tag) => ({ id: tag.id, label: tag.page.name })));
    if ((part.page + 1) * part.size >= part.totalElements) {
      break;
    }
  }
  return tags;
}

/** Parents first, children right after, for lists to choose from. */
export function flatCategories(tree: Category[]): { id: string; label: string; parent: boolean }[] {
  return tree.flatMap((top) => [
    { id: top.id, label: top.page.name, parent: true },
    ...top.children.map((child) => ({ id: child.id, label: `${top.page.name} › ${child.page.name}`, parent: false })),
  ]);
}

export function pageNumber(value: string | undefined): number {
  return Math.max(0, Number.parseInt(value ?? "0", 10) || 0);
}
