import { NewPostForm } from "@/components/blog/new-post-form";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { requireBlog } from "@/lib/blog/server";

export default async function NewPostPage() {
  await requireBlog("blogWrite");
  return (
    <DashboardPage title="New post">
      <NewPostForm />
    </DashboardPage>
  );
}
