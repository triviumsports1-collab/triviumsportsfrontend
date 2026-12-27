import { requirePage } from "@/lib/api/server";
import { AccessManager } from "@/components/blog/access-manager";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { pageMetadata } from "@/lib/auth/access";
import { blogGet } from "@/lib/blog/server";
import type { BlogStaff } from "@/lib/blog/types";

export const metadata = pageMetadata("/dashboard/blog/access");

export default async function BlogAccessPage() {
  const me = await requirePage("/dashboard/blog/access");
  const people = await blogGet<BlogStaff[]>("/staff");
  return (
    <DashboardPage
      title="Blog access"
      description="Who on the Trivium Sports team may work on the blog. A change works at once. Only admins upload pictures and manage the gallery. Editors and moderators decide on comments."
    >
      <AccessManager people={people} comments={me.features?.blogModerate === true} />
    </DashboardPage>
  );
}
