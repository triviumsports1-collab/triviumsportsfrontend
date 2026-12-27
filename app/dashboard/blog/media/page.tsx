import { MediaLibrary } from "@/components/blog/media-library";
import { inputClass, labelClass, outlineButton } from "@/components/blog/ui";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { Pages } from "@/components/saas/invitation-list";
import { readJson, springFetch, requirePage } from "@/lib/api/server";
import type { PageResponse } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { pageNumber } from "@/lib/blog/server";
import type { MediaItem } from "@/lib/blog/types";

export const metadata = pageMetadata("/dashboard/blog/media");

export default async function BlogMediaPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const me = await requirePage("/dashboard/blog/media");
  const admin = me.features?.blogAdmin === true;
  const query = await searchParams;
  const q = query.q?.slice(0, 100) ?? "";
  const params = new URLSearchParams({ q, size: "18", page: String(pageNumber(query.page)) });
  const media = await readJson<PageResponse<MediaItem>>(await springFetch(`/api/v1/admin/media?${params}`));
  return (
    <DashboardPage title="Picture library">
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Pictures for posts, authors and the gallery. {admin ? "Only admins add and change them." : "An admin adds new ones."}
      </p>
      <form action="/dashboard/blog/media" className="flex max-w-lg items-end gap-2">
        <label className={`${labelClass} flex-1`}>
          Search pictures
          <input type="search" name="q" defaultValue={q} maxLength={100} className={inputClass} />
        </label>
        <button type="submit" className={outlineButton}>
          Search
        </button>
      </form>
      <MediaLibrary items={media.content} admin={admin} />
      {media.content.length === 0 ? (
        <EmptyState title={q ? "No pictures match" : "No pictures yet"} body={q ? "Try another word." : "Uploaded pictures appear here."} />
      ) : null}
      <Pages
        page={media.page}
        size={media.size}
        total={media.totalElements}
        href={(page) => `/dashboard/blog/media?${new URLSearchParams({ q, page: String(page) })}`}
      />
    </DashboardPage>
  );
}
