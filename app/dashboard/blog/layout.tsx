import type { ReactNode } from "react";
import { SectionTabs } from "@/components/saas/section-tabs";
import { requireArea } from "@/lib/api/server";
import { menuFor } from "@/lib/auth/access";

export default async function BlogLayout({ children }: { children: ReactNode }) {
  const me = await requireArea("blog");
  return (
    <>
      <SectionTabs label="Blog" menu={menuFor(me, "blog")} />
      {children}
    </>
  );
}
