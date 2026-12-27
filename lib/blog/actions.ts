"use server";

import { revalidatePath } from "next/cache";
import { fieldErrorMap, isRecord, parseProblem } from "@/lib/api/problem";
import { actionFetch } from "@/lib/api/server";
import type { Action } from "@/lib/auth/access";
import type { PageResponse } from "@/lib/api/types";
import { pictureIds } from "@/lib/blog/post-form";
import { TRY_AGAIN, type Failure, type Result } from "@/lib/blog/result";
import type {
  AuthorInput,
  Autosave,
  BlogRole,
  Category,
  CheckResult,
  CommentActionResult,
  CommentStatus,
  DenylistHit,
  Issue,
  MediaItem,
  ModeratedComment,
  Post,
  PostInput,
  SlugCheck,
  Tag,
  TermInput,
  UploadTicket,
} from "@/lib/blog/types";

const BLOG = "/api/v1/admin/blog";
const MEDIA = "/api/v1/admin/media";
const GALLERY = "/api/v1/admin/gallery";
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Ids come from the browser and become part of an address, so nothing else may pass. */
function ref(id: string): string {
  if (!ID.test(id)) {
    throw new Error("Not an id");
  }
  return id;
}

function failure(status: number, body: unknown): Failure {
  if (status === 401) {
    // No redirect: unsaved text on the screen would be lost.
    return { ok: false, signedOut: true, detail: "You are signed out. Sign in again in another tab, then try once more." };
  }
  const problem = parseProblem(body);
  const raw = isRecord(body) ? body : {};
  const fieldErrors = fieldErrorMap(problem);
  const hasFields = Object.keys(fieldErrors).length > 0;
  const result: Failure = {
    ok: false,
    detail: hasFields ? undefined : status >= 500 && status !== 503 ? TRY_AGAIN : (problem?.detail ?? TRY_AGAIN),
    fieldErrors,
    field: problem?.field,
  };
  if (typeof raw.currentVersion === "number") {
    result.conflict = {
      currentVersion: raw.currentVersion,
      changedBy: typeof raw.changedBy === "string" ? raw.changedBy : null,
      changedAt: typeof raw.changedAt === "string" ? raw.changedAt : null,
    };
  }
  if (typeof raw.suggestion === "string") {
    result.suggestion = raw.suggestion;
  }
  if (typeof raw.posts === "number") {
    result.posts = raw.posts;
  }
  if (Array.isArray(raw.uses)) {
    result.uses = raw.uses.filter((item): item is string => typeof item === "string");
  }
  if (Array.isArray(raw.missing) || Array.isArray(raw.denylistHits)) {
    result.check = {
      missing: (raw.missing ?? []) as Issue[],
      warnings: (raw.warnings ?? []) as Issue[],
      denylistHits: (raw.denylistHits ?? []) as DenylistHit[],
    };
  }
  return result;
}

async function call<T>(action: Action, method: string, path: string, body?: unknown): Promise<Result<T>> {
  try {
    const response = await actionFetch(action, path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
    const payload: unknown = response.status === 204 ? null : await response.json().catch(() => null);
    return response.ok ? { ok: true, data: payload as T } : failure(response.status, payload);
  } catch {
    return { ok: false, detail: TRY_AGAIN };
  }
}

/* Posts. These do not revalidate: the editor keeps its own state and asks for a refresh when it wants one. */

export async function createPostAction(title: string): Promise<Result<Post>> {
  return call("blog.write", "POST", `${BLOG}/posts`, { title });
}

export async function loadPostAction(id: string): Promise<Result<{ post: Post; pictures: MediaItem[] }>> {
  const loaded = await call<Post>("blog.write", "GET", `${BLOG}/posts/${ref(id)}`);
  if (!loaded.ok) {
    return loaded;
  }
  const wanted = pictureIds(loaded.data.autosave?.post).slice(0, 100);
  const more = wanted.length > 0 ? await call<PageResponse<MediaItem>>("blog.write", "GET", `${MEDIA}?ids=${wanted.map(ref).join(",")}`) : null;
  return { ok: true, data: { post: loaded.data, pictures: [...loaded.data.media, ...(more?.ok ? more.data.content : [])] } };
}

export async function savePostAction(
  id: string,
  input: { version: number; significantUpdate: boolean; note: string | null; post: PostInput },
): Promise<Result<Post>> {
  return call("blog.write", "PUT", `${BLOG}/posts/${ref(id)}`, input);
}

/** Keeps unsaved text safe and checks it, in one round trip. */
export async function autosavePostAction(
  id: string,
  baseVersion: number,
  post: PostInput,
): Promise<{ saved: Result<Autosave>; check: Result<CheckResult> }> {
  const path = `${BLOG}/posts/${ref(id)}`;
  const [saved, check] = await Promise.all([
    call<Autosave>("blog.write", "PUT", `${path}/autosave`, { baseVersion, post }),
    call<CheckResult>("blog.write", "POST", `${path}/check`, post),
  ]);
  return { saved, check };
}

export async function discardAutosaveAction(id: string): Promise<Result> {
  return call("blog.write", "DELETE", `${BLOG}/posts/${ref(id)}/autosave`);
}

export async function changePostAction(
  id: string,
  change: "publish" | "unpublish",
  version: number,
): Promise<Result<Post>> {
  return call("blog.write", "POST", `${BLOG}/posts/${ref(id)}/${change === "publish" ? "publish" : "unpublish"}`, { version });
}

export async function schedulePostAction(id: string, version: number, scheduledLocal: string): Promise<Result<Post>> {
  return call("blog.write", "POST", `${BLOG}/posts/${ref(id)}/schedule`, { version, scheduledLocal });
}

export async function archivePostAction(
  id: string,
  version: number,
  replacementPostId: string | null,
): Promise<Result<Post>> {
  return call("blog.write", "POST", `${BLOG}/posts/${ref(id)}/archive`, { version, replacementPostId });
}

export async function requestReviewAction(id: string, requested: boolean): Promise<Result<Post>> {
  return call("blog.write", "POST", `${BLOG}/posts/${ref(id)}/review-request`, { requested });
}

export async function deletePostAction(id: string, version: number): Promise<Result> {
  const result = await call<null>("blog.write", "DELETE", `${BLOG}/posts/${ref(id)}?version=${Number(version)}`);
  revalidatePath("/dashboard/blog");
  return result;
}

export async function restorePostAction(id: string): Promise<Result<Post>> {
  const result = await call<Post>("blog.write", "POST", `${BLOG}/posts/${ref(id)}/restore`);
  revalidatePath("/dashboard/blog");
  return result;
}

export async function restoreRevisionAction(id: string, revision: number, version: number): Promise<Result<Post>> {
  return call("blog.write", "POST", `${BLOG}/posts/${ref(id)}/revisions/${Number(revision)}/restore`, { version });
}

export async function previewLinkAction(id: string): Promise<Result<{ url: string; expiresAt: string }>> {
  return call("blog.write", "POST", `${BLOG}/posts/${ref(id)}/preview-link`);
}

/** Published posts by title, to point readers of an archived post to. */
export async function findPostsAction(query: string): Promise<Result<PageResponse<{ id: string; title: string }>>> {
  return call("blog.write", "GET", `${BLOG}/posts?status=PUBLISHED&size=10&q=${encodeURIComponent(query)}`);
}

export async function checkSlugAction(
  type: "post" | "category" | "tag" | "author",
  slug: string,
  id: string | null,
): Promise<Result<SlugCheck>> {
  const query = new URLSearchParams({ type, slug });
  if (id) {
    query.set("id", ref(id));
  }
  return call("blog.write", "GET", `${BLOG}/slugs/check?${query}`);
}

/* Categories, tags and authors. */

export async function saveCategoryAction(
  id: string | null,
  input: { version: number | null; parentId: string | null; page: TermInput },
): Promise<Result<Category>> {
  const result = await call<Category>("blog.edit", id ? "PUT" : "POST", `${BLOG}/categories${id ? `/${ref(id)}` : ""}`, input);
  revalidatePath("/dashboard/blog/categories");
  return result;
}

export async function orderCategoriesAction(parentId: string | null, ids: string[]): Promise<Result<Category[]>> {
  const result = await call<Category[]>("blog.edit", "PUT", `${BLOG}/categories/order`, { parentId, ids });
  revalidatePath("/dashboard/blog/categories");
  return result;
}

export async function saveTagAction(
  id: string | null,
  input: { version: number | null; page: TermInput },
): Promise<Result<Tag>> {
  const result = await call<Tag>("blog.edit", id ? "PUT" : "POST", `${BLOG}/tags${id ? `/${ref(id)}` : ""}`, input);
  revalidatePath("/dashboard/blog/tags");
  return result;
}

export async function findTagsAction(query: string): Promise<Result<PageResponse<Tag>>> {
  return call("blog.write", "GET", `${BLOG}/tags?size=10&q=${encodeURIComponent(query)}`);
}

export async function saveAuthorAction(
  id: string | null,
  input: AuthorInput & { version: number | null },
): Promise<Result<{ id: string }>> {
  const result = await call<{ id: string }>("blog.edit", id ? "PUT" : "POST", `${BLOG}/authors${id ? `/${ref(id)}` : ""}`, input);
  revalidatePath("/dashboard/blog/authors");
  return result;
}

/** @param moveTo who or what takes over the posts */
export async function deleteTermAction(
  type: "categories" | "tags" | "authors",
  id: string,
  version: number,
  moveTo: string | null,
): Promise<Result> {
  const kind = type === "tags" ? "tags" : type === "authors" ? "authors" : "categories";
  const query = new URLSearchParams({ version: String(Number(version)) });
  if (moveTo) {
    query.set(kind === "tags" ? "mergeInto" : "reassignTo", ref(moveTo));
  }
  const result = await call<null>("blog.edit", "DELETE", `${BLOG}/${kind}/${ref(id)}?${query}`);
  revalidatePath(`/dashboard/blog/${kind}`);
  return result;
}

/* Who may use the blog. */

/** `role` null with `notify` on is for admins only: they keep full access and just get the comment emails. */
export async function setBlogAccessAction(
  userId: string,
  access: { role: BlogRole | null; notify: boolean },
): Promise<Result> {
  const path = `${BLOG}/staff/${ref(userId)}`;
  const result =
    access.role || access.notify
      ? await call<null>("blog.admin", "PUT", path, { blogRole: access.role, notifyComments: access.notify })
      : await call<null>("blog.admin", "DELETE", path);
  revalidatePath("/dashboard/blog/access");
  return result;
}

/* Pictures. */

export async function listMediaAction(query: string, page: number): Promise<Result<PageResponse<MediaItem>>> {
  return call("blog.write", "GET", `${MEDIA}?size=18&page=${Math.max(0, Number(page) || 0)}&q=${encodeURIComponent(query)}`);
}

export async function createUploadAction(input: {
  contentType: string;
  byteSize: number;
  fileName: string;
}): Promise<Result<UploadTicket>> {
  return call("blog.admin", "POST", `${MEDIA}/uploads`, input);
}

export async function completeUploadAction(id: string, alt: string | null): Promise<Result<MediaItem>> {
  return call("blog.admin", "POST", `${MEDIA}/${ref(id)}/complete`, { alt });
}

export async function updateMediaAction(
  id: string,
  text: { alt: string | null; caption: string | null },
): Promise<Result<MediaItem>> {
  return call("blog.admin", "PATCH", `${MEDIA}/${ref(id)}`, text);
}

export async function deleteMediaAction(id: string): Promise<Result> {
  return call("blog.admin", "DELETE", `${MEDIA}/${ref(id)}`);
}

/* The gallery page. */

export async function addToGalleryAction(mediaId: string): Promise<Result<{ id: string }>> {
  return call("blog.admin", "POST", GALLERY, { mediaId: ref(mediaId) });
}

export async function updateGalleryAction(id: string, text: { alt: string; caption: string | null }): Promise<Result> {
  return call("blog.admin", "PUT", `${GALLERY}/${ref(id)}`, text);
}

export async function orderGalleryAction(ids: string[]): Promise<Result> {
  return call("blog.admin", "PUT", `${GALLERY}/order`, { ids });
}

export async function removeFromGalleryAction(id: string): Promise<Result> {
  return call("blog.admin", "DELETE", `${GALLERY}/${ref(id)}`);
}

/* Comments. The API refreshes the post's public page itself; these only refresh the queue. */

const COMMENTS = `${BLOG}/comments`;

export async function commentActionsAction(ids: string[], action: CommentStatus): Promise<Result<CommentActionResult[]>> {
  const result = await call<CommentActionResult[]>("blog.moderate", "POST", `${COMMENTS}/actions`, { ids: ids.map(ref), action });
  revalidatePath("/dashboard/blog/comments");
  return result;
}

export async function editCommentAction(id: string, version: number, body: string): Promise<Result<ModeratedComment>> {
  const result = await call<ModeratedComment>("blog.moderate", "PATCH", `${COMMENTS}/${ref(id)}`, { version, body });
  revalidatePath("/dashboard/blog/comments");
  return result;
}

export async function replyCommentAction(id: string, body: string): Promise<Result<ModeratedComment>> {
  const result = await call<ModeratedComment>("blog.moderate", "POST", `${COMMENTS}/${ref(id)}/replies`, { body });
  revalidatePath("/dashboard/blog/comments");
  return result;
}
