import type { ReactNode } from "react";
import { BlogSubnav } from "@/components/blog/blog-subnav";
import { requireBlog } from "@/lib/blog/server";

export default async function BlogLayout({ children }: { children: ReactNode }) {
  const me = await requireBlog("blogWrite", "blogModerate");
  return (
    <>
      <BlogSubnav
        write={me.features?.blogWrite === true}
        edit={me.features?.blogEdit === true}
        moderate={me.features?.blogModerate === true}
        admin={me.features?.blogAdmin === true}
      />
      {children}
    </>
  );
}
