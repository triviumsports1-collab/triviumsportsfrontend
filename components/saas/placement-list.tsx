import type { Placement } from "@/lib/api/types";
import { placementStateLabel } from "@/components/saas/placement-timeline";

type Row = Placement & { title: string };

/** Read-only placements for clubs and coaches: where, what role, which venues, and any pause. No rates. */
export function PlacementList({ rows, empty }: { rows: Row[]; empty: string }) {
  if (rows.length === 0) {
    return <p className="text-sm text-ink-muted">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => {
        const venues = row.venues ?? [];
        return (
          <li key={row.id} className="grid gap-1 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-ink">{row.title}</p>
              <span className="inline-flex rounded-full bg-brand/20 px-2.5 py-1 text-xs font-semibold text-ink">
                {placementStateLabel(row.state, row.status)}
              </span>
            </div>
            <p className="text-ink-muted">
              {row.roleLabel ? `${row.roleLabel} · ` : ""}
              {row.startsOn ?? "—"} → {row.endsOn ?? "no end date"}
            </p>
            <p className="text-ink-muted">
              {venues.length === 0 ? "Every venue" : venues.map((venue) => venue.name).join(", ")}
            </p>
            {row.pausedFrom ? (
              <p className="text-ink">
                Paused {row.pausedFrom} → {row.pausedUntil ?? "until further notice"}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
