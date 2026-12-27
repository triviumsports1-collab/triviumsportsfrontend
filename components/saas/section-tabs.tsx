"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MenuGroup } from "@/lib/auth/access";
import { activePage } from "@/lib/auth/active-page";

/** Tabs for a section with several pages. `menu` already holds only what the person can use. */
export function SectionTabs({ label, menu }: { label: string; menu: MenuGroup[] }) {
  const tabs = menu.flatMap((group) => group.items);
  const current = activePage(tabs.map((tab) => tab.href), usePathname());
  return (
    <nav className="border-b border-line bg-white" aria-label={label}>
      <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 py-2">
        {tabs.map((tab) => {
          const active = tab.href === current;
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
