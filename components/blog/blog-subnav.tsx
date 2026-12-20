"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function BlogSubnav({
  write,
  edit,
  moderate,
  admin,
}: {
  write: boolean;
  edit: boolean;
  moderate: boolean;
  admin: boolean;
}) {
  const pathname = usePathname();
  const tabs = [
    ...(write ? [{ href: "/dashboard/blog", label: "Posts" }] : []),
    ...(moderate ? [{ href: "/dashboard/blog/comments", label: "Comments" }] : []),
    ...(edit
      ? [
          { href: "/dashboard/blog/categories", label: "Categories" },
          { href: "/dashboard/blog/tags", label: "Tags" },
          { href: "/dashboard/blog/authors", label: "Authors" },
        ]
      : []),
    ...(write ? [{ href: "/dashboard/blog/media", label: "Pictures" }] : []),
    ...(admin
      ? [
          { href: "/dashboard/blog/gallery", label: "Gallery" },
          { href: "/dashboard/blog/access", label: "Access" },
        ]
      : []),
  ];
  return (
    <nav className="border-b border-line bg-white" aria-label="Blog">
      <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 py-2">
        {tabs.map((tab) => {
          const active =
            tab.href === "/dashboard/blog"
              ? pathname === tab.href || pathname.startsWith("/dashboard/blog/posts")
              : pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={
                active
                  ? "inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
                  : "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-ink-muted hover:bg-canvas hover:text-ink"
              }
              aria-current={active ? "page" : undefined}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
