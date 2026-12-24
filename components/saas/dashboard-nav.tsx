"use client";

import { useRouter } from "next/navigation";
import type { Role } from "@/lib/auth/roles";

type Link = { href: string; label: string };

/** What the person may do across the clubs they belong to (from `/me` memberships; the API checks every call). */
export type ClubAccess = { manage: boolean; billing: boolean; admin: boolean };

const links: Record<string, Link[]> = {
  COACH: [
    { href: "/dashboard/coach", label: "Home" },
    { href: "/dashboard/coach/timesheets", label: "Hours" },
    { href: "/dashboard/coach/shifts", label: "Shifts" },
    { href: "/dashboard/coach/compliance", label: "Work authorization" },
    { href: "/dashboard/coach/pay", label: "Pay" },
  ],
  FINANCE: [
    { href: "/dashboard/finance", label: "Remittance" },
    { href: "/dashboard/security", label: "Security" },
  ],
  ADMIN: [
    { href: "/dashboard/admin/forms", label: "Forms" },
    { href: "/dashboard/ops", label: "Ops" },
    { href: "/dashboard/finance", label: "Finance" },
  ],
};

/** Club links the person can use: no links to pages that would only answer "not allowed". */
function clubNav(access: ClubAccess, invitations: boolean, placements: boolean): Link[] {
  const items: Link[] = [{ href: "/dashboard/club", label: "Home" }];
  // Every member sees which coaches Trivium has placed at the club (read only).
  if (placements) items.push({ href: "/dashboard/club/coaches", label: "Coaches" });
  if (access.manage) {
    items.push(
      { href: "/dashboard/club/hiring", label: "Hiring" },
      { href: "/dashboard/club/timesheets", label: "Hours" },
    );
  }
  // Every member can see the schedule and venues; only people who run the club change them.
  items.push(
    { href: "/dashboard/club/shifts", label: "Shifts" },
    { href: "/dashboard/club/venues", label: "Venues" },
  );
  if (access.billing) items.push({ href: "/dashboard/club/invoices", label: "Invoices" });
  if (access.admin) items.push({ href: "/dashboard/club/compliance", label: "Authorization" });
  if (access.manage && invitations) items.push({ href: "/dashboard/club/people", label: "People" });
  return items;
}

function navFor(role: Role, invitations: boolean, club: ClubAccess, placements: boolean): Link[] {
  if (role === "COACH") return links.COACH;
  if (role === "EMPLOYER" || role === "CLUB_DIRECTOR" || role === "CLUB_BILLING") return clubNav(club, invitations, placements);
  if (role === "TRIVIUM_FINANCE") return links.FINANCE;
  if (role === "SUPER_ADMIN") return links.ADMIN;
  if (role === "ATHLETE" || role === "CANDIDATE") return [{ href: "/dashboard/athlete", label: "Home" }];
  return [{ href: "/dashboard/ops", label: "Overview" }];
}

export function DashboardNav({
  role,
  email,
  invitations = false,
  blog = false,
  club = { manage: false, billing: false, admin: false },
  placements = false,
}: {
  role: Role;
  email: string;
  invitations?: boolean;
  blog?: boolean;
  club?: ClubAccess;
  placements?: boolean;
}) {
  const router = useRouter();
  const items = [...navFor(role, invitations, club, placements), ...(blog ? [{ href: "/dashboard/blog", label: "Blog" }] : [])];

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
