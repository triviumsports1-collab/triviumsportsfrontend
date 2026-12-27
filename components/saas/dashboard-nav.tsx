"use client";

import { useRouter } from "next/navigation";
import type { MenuGroup } from "@/lib/auth/access";

/** Plain links on purpose: hours and venues need a full page load before the browser may ask for a location. */
export function DashboardNav({ email, menu }: { email: string; menu: MenuGroup[] }) {
  const router = useRouter();
  const items = menu.flatMap((group) => group.items);

  async function logout() {
    await fetch("/api/session/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <a href="/dashboard" className="font-semibold tracking-tight text-ink">
          Trivium Sports
        </a>
        <nav className="flex flex-wrap gap-2" aria-label="Workspace">
          {items.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-ink-muted hover:bg-canvas hover:text-ink"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-3 text-sm text-ink-muted">
          <span className="hidden sm:inline">{email}</span>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex min-h-11 items-center rounded-full border border-line px-4 font-medium text-ink"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
