import type { PlacementState, PlacementTimelineEntry } from "@/lib/api/types";

const ACTIONS: Record<PlacementTimelineEntry["action"], string> = {
  CREATED: "Placed",
  EDITED: "Changed",
  PAUSED: "Paused",
  RESUMED: "Resumed",
  ENDED: "Ended",
  TRANSFERRED_OUT: "Moved away",
  TRANSFERRED_IN: "Moved here",
  GATE_OVERRIDDEN: "Check overridden",
  RATE_CHANGED: "Rate changed",
  BACKFILLED: "Recorded",
};

const STATES: Record<PlacementState, string> = {
  SCHEDULED: "Starts soon",
  ACTIVE: "Active",
  PAUSED: "Paused",
  ENDING: "Ending",
  ENDED: "Ended",
};

export function placementStateLabel(state: PlacementState | null | undefined, status?: string | null): string {
  if (state) return STATES[state];
  return status === "ENDED" ? "Ended" : "Active";
}

/** The placement's history, oldest first. Staff see who made each change and why; others see "Trivium Sports". */
export function PlacementTimeline({ entries }: { entries: PlacementTimelineEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-sm text-ink-muted">No history yet.</p>;
  }
  return (
    <ol className="grid gap-3 border-l-2 border-brand/40 pl-4">
      {entries.map((entry) => (
        <li key={entry.id} className="text-sm">
          <p className="font-semibold text-ink">
            {ACTIONS[entry.action] ?? entry.action}
            {entry.effectiveOn ? <span className="font-normal text-ink-muted"> · from {entry.effectiveOn}</span> : null}
          </p>
          <p className="text-xs text-ink-muted">
            {new Date(entry.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
            {entry.actor ? ` · ${entry.actor}` : ""}
          </p>
          {entry.reason ? <p className="mt-1 text-ink">{entry.reason}</p> : null}
        </li>
      ))}
    </ol>
  );
}
