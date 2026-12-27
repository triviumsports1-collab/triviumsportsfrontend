import { GalleryManager } from "@/components/blog/gallery-manager";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { readJson, springFetch, requirePage } from "@/lib/api/server";
import { pageMetadata } from "@/lib/auth/access";
import type { GalleryItem } from "@/lib/blog/types";

export const metadata = pageMetadata("/dashboard/blog/gallery");

export default async function GalleryAdminPage() {
  await requirePage("/dashboard/blog/gallery");
  const items = await readJson<GalleryItem[]>(await springFetch("/api/v1/admin/gallery"));
  return (
    <DashboardPage
      title="Gallery"
      description="Pictures for the gallery page, in the order visitors will see them. The page is not public yet. Only add pictures we may publish; for anyone under 18, a parent or guardian has to agree."
    >
      <GalleryManager items={items} />
      {items.length === 0 ? <EmptyState title="The gallery is empty" body="Pictures you add appear here." /> : null}
    </DashboardPage>
  );
}
