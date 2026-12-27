import { requirePage } from "@/lib/api/server";
import { NewPostForm } from "@/components/blog/new-post-form";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/blog/posts/new");

export default async function NewPostPage() {
  await requirePage("/dashboard/blog/posts/new");
  return (
    <DashboardPage title="New post">
      <NewPostForm />
    </DashboardPage>
  );
}
