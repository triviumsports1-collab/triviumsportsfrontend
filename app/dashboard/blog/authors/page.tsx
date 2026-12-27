import { requirePage } from "@/lib/api/server";
import { AuthorManager } from "@/components/blog/author-manager";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { pageMetadata } from "@/lib/auth/access";
import { blogGet, picturesById } from "@/lib/blog/server";
import type { Author, BlogStaff } from "@/lib/blog/types";

export const metadata = pageMetadata("/dashboard/blog/authors");

export default async function BlogAuthorsPage() {
  const me = await requirePage("/dashboard/blog/authors");
  const admin = me.features?.blogAdmin === true;
  const [authors, staff] = await Promise.all([
    blogGet<Author[]>("/authors"),
    admin ? blogGet<BlogStaff[]>("/staff") : null,
  ]);
  const pictures = await picturesById(authors.map((author) => author.page.ogMediaId));
  return (
    <DashboardPage
      title="Authors"
      description="The people readers see as writers. Show only details the person has agreed to publish."
    >
      <AuthorManager
        authors={authors}
        pictures={pictures}
        accounts={staff?.map((person) => ({ id: person.userId, email: person.email })) ?? null}
        canUpload={admin}
      />
      {authors.length === 0 ? <EmptyState title="No authors yet" body="A post needs an author before it can be published." /> : null}
    </DashboardPage>
  );
}
