import { StatusBadge } from "@/components/saas/status-badge";
import type { Shift } from "@/lib/api/types";
import { statusBadge } from "@/lib/saas/status";
import { formatSpanInZone, formatWeekdayInZone } from "@/lib/saas/time-format";

/** Only for clubs that set no time zone; the club's own shifts page uses the same one. */
const FALLBACK_ZONE = "America/New_York";

/** A coach's shifts, in the venue's own time. */
export function ShiftList({ shifts, clubName }: { shifts: Shift[]; clubName: Map<string, string> }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {shifts.map((shift) => {
        const zone = shift.timeZone ?? FALLBACK_ZONE;
        const place = shift.venueName ?? shift.location;
        return (
          <li key={shift.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
            <div className="min-w-0">
              <p className="font-medium">
                {formatWeekdayInZone(shift.startsAt, zone)}, {formatSpanInZone(shift.startsAt, shift.endsAt, zone)}
              </p>
              <p className="text-sm text-ink-muted">
                {[shift.activityType, place, clubName.get(shift.organizationId)].filter(Boolean).join(" · ") || "Court"}
              </p>
            </div>
            {shift.status === "CANCELLED" ? <StatusBadge {...statusBadge(shift.status)} /> : null}
          </li>
        );
      })}
    </ul>
  );
}
