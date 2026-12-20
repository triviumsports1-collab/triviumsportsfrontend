import { CategoryManager } from "@/components/blog/category-manager";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { blogGet, picturesById, requireBlog } from "@/lib/blog/server";
import type { Category } from "@/lib/blog/types";

export default async function BlogCategoriesPage() {
  const me = await requireBlog("blogEdit");
  const tree = await blogGet<Category[]>("/categories");
  const pictures = await picturesById(tree.flatMap((top) => [top, ...top.children]).map((item) => item.page.ogMediaId));
  return (
    <DashboardPage title="Categories">
      <CategoryManager tree={tree} pictures={pictures} canUpload={me.features?.blogAdmin === true} />
    </DashboardPage>
  );
}
