import Link from "next/link";
import type { Organization } from "@/lib/api/types";

/** Choose a club. Shown only to people who belong to more than one. */
export function ClubSwitcher({ clubs, current, path }: { clubs: Organization[]; current: string; path: string }) {
  if (clubs.length < 2) return null;
  return (
    <nav aria-label="Choose club" className="flex flex-wrap gap-2">
      {clubs.map((club) => (
        <Link
          key={club.id}
          href={`${path}?org=${club.id}`}
          aria-current={club.id === current ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${
            club.id === current ? "border-brand bg-brand text-ink" : "border-line bg-white"
          }`}
        >
          {club.name}
        </Link>
      ))}
    </nav>
  );
}
