import { MediaLibrary } from "@/components/blog/media-library";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { Pager } from "@/components/saas/pager";
import { SearchForm } from "@/components/saas/search-form";
import { readJson, springFetch, requirePage } from "@/lib/api/server";
import type { PageResponse } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import type { MediaItem } from "@/lib/blog/types";
import { apiPage, serverSlice, withQuery } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/blog/media");

export default async function BlogMediaPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const me = await requirePage("/dashboard/blog/media");
  const admin = me.features?.blogAdmin === true;
  const query = await searchParams;
  const q = query.q?.slice(0, 100) ?? "";
  const params = new URLSearchParams({ q, size: "18", page: String(apiPage(query.page)) });
  const media = await readJson<PageResponse<MediaItem>>(await springFetch(`/api/v1/admin/media?${params}`));
  return (
    <DashboardPage
      title="Picture library"
      description={<>Pictures for posts, authors and the gallery. {admin ? "Only admins add and change them." : "An admin adds new ones."}</>}
    >
      <SearchForm q={q} placeholder="File name or description" />
      <MediaLibrary items={media.content} admin={admin} />
      {media.content.length === 0 ? (
        <EmptyState title={q ? "No pictures match" : "No pictures yet"} body={q ? "Try another word." : "Uploaded pictures appear here."} />
      ) : null}
      <Pager slice={serverSlice(media)} label="Pages of pictures" href={(page) => withQuery("/dashboard/blog/media", { q, page })} />
    </DashboardPage>
  );
}
