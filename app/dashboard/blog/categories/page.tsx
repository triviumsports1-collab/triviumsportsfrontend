import { requirePage } from "@/lib/api/server";
import { CategoryManager } from "@/components/blog/category-manager";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { pageMetadata } from "@/lib/auth/access";
import { blogGet, picturesById } from "@/lib/blog/server";
import type { Category } from "@/lib/blog/types";

export const metadata = pageMetadata("/dashboard/blog/categories");

export default async function BlogCategoriesPage() {
  const me = await requirePage("/dashboard/blog/categories");
  const tree = await blogGet<Category[]>("/categories");
  const pictures = await picturesById(tree.flatMap((top) => [top, ...top.children]).map((item) => item.page.ogMediaId));
  return (
    <DashboardPage
      title="Categories"
      description="Every post has one category. A category can have subcategories, one level deep. Drag to change the order, or use the arrows."
    >
      <CategoryManager tree={tree} pictures={pictures} canUpload={me.features?.blogAdmin === true} />
    </DashboardPage>
  );
}
