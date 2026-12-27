import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { Shift } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { statusLabel } from "@/lib/saas/labels";
import { formatInZone, formatTimeInZone } from "@/lib/saas/time-format";

export const metadata = pageMetadata("/dashboard/coach/shifts");

/** Only for clubs that set no time zone; the club's own shifts page uses the same one. */
const FALLBACK_ZONE = "America/New_York";

export default async function CoachShiftsPage() {
  await requirePage("/dashboard/coach/shifts");
  const response = await springFetch("/api/v1/me/shifts");
  let loadFailed: number | null = null;
  const shifts = response.ok ? await readJson<Shift[]>(response) : [];
  loadFailed ??= failedStatus(response);
  return (
    <DashboardPage title="Shifts">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      {loadFailed ? null : shifts.length === 0 ? (
        <EmptyState title="No shifts assigned" body="Your club will post court times here." />
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {shifts.map((shift) => (
            <li key={shift.id} className="px-4 py-3">
              <p className="font-medium">{shift.location ?? "Court"} · {statusLabel(shift.status)}</p>
              <p className="text-sm text-ink-muted">
                {formatInZone(shift.startsAt, shift.timeZone ?? FALLBACK_ZONE)} –{" "}
                {formatTimeInZone(shift.endsAt, shift.timeZone ?? FALLBACK_ZONE)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}
