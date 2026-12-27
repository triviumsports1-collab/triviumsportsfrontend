import { StatusBadge } from "@/components/saas/status-badge";
import type { Placement } from "@/lib/api/types";
import { placementBadge } from "@/lib/saas/status";
import { formatDate } from "@/lib/saas/time-format";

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
              <StatusBadge {...placementBadge(row.state, row.status)} />
            </div>
            <p className="text-ink-muted">
              {row.roleLabel ? `${row.roleLabel} · ` : ""}
              {row.startsOn ? `From ${formatDate(row.startsOn)}` : "No start date"}
              {row.endsOn ? ` to ${formatDate(row.endsOn)}` : ", no end date"}
            </p>
            <p className="text-ink-muted">
              {venues.length === 0 ? "Every venue" : venues.map((venue) => venue.name).join(", ")}
            </p>
            {row.pausedFrom ? (
              <p className="text-ink">
                Paused from {formatDate(row.pausedFrom)}{" "}
                {row.pausedUntil ? `to ${formatDate(row.pausedUntil)}` : "until further notice"}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
