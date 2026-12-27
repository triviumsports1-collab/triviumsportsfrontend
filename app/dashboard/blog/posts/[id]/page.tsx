import { requirePage } from "@/lib/api/server";
import { notFound } from "next/navigation";
import { PostEditor } from "@/components/blog/post-editor";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { ApiProblemError } from "@/lib/api/problem";
import { pageMetadata } from "@/lib/auth/access";
import { allTags, blogGet, flatCategories, loadPost } from "@/lib/blog/server";
import type { Author, Category } from "@/lib/blog/types";
import { guides } from "@/lib/content/guides";
import { isLive, pages } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMetadata("/dashboard/blog/posts/[id]");

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePage("/dashboard/blog/posts/[id]");
  const { id } = await params;
  const [{ post, pictures }, categories, authors, tags] = await Promise.all([
    loadPost(id).catch((error: unknown) => {
      if (error instanceof ApiProblemError && [400, 403, 404].includes(error.status)) {
        notFound();
      }
      throw error;
    }),
    blogGet<Category[]>("/categories"),
    blogGet<Author[]>("/authors"),
    allTags(),
  ]);
  return (
    <DashboardPage title="Edit post" wide>
      <PostEditor
        initial={post}
        pictures={pictures}
        categories={flatCategories(categories)}
        authors={authors
          .filter((author) => author.active || author.id === post.post.authorId)
          .map((author) => ({ id: author.id, label: author.page.name }))}
        tags={tags}
        guides={guides.map((guide) => ({ title: guide.title, path: pages[guide.key].path, live: isLive(guide.key) }))}
        site={site.url}
        canUpload={me.features?.blogAdmin === true}
      />
    </DashboardPage>
  );
}
