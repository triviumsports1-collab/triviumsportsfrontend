import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { PlacementList } from "@/components/saas/placement-list";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { Placement, Shift, Timesheet } from "@/lib/api/types";
import { needsCoachReply } from "@/lib/saas/review-thread";

export default async function CoachHomePage() {
  const me = await requirePage("/dashboard/coach");
  const clock = me.features?.timeTimedEntries === true && me.features?.timeClock === true;
  const [timesheetsRes, shiftsRes, placementsRes] = await Promise.all([
    springFetch("/api/v1/me/timesheets"),
    springFetch("/api/v1/me/shifts"),
    springFetch("/api/v1/me/placements"),
  ]);
  let loadFailed: number | null = null;
  const timesheets = timesheetsRes.ok ? await readJson<Timesheet[]>(timesheetsRes) : [];
  loadFailed ??= failedStatus(timesheetsRes);
  const shifts = shiftsRes.ok ? await readJson<Shift[]>(shiftsRes) : [];
  loadFailed ??= failedStatus(shiftsRes);
  const placements = placementsRes.ok ? await readJson<Placement[]>(placementsRes) : [];
  loadFailed ??= failedStatus(placementsRes);
  const queried = me.features?.timeQueries === true ? timesheets.filter(needsCoachReply).length : 0;
  return (
    <DashboardPage title="Coach workspace">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      {queried > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand bg-white p-4">
          <p className="font-medium">
            {queried} {queried === 1 ? "entry needs" : "entries need"} your reply
          </p>
          <a
            href="/dashboard/coach/timesheets#needs-reply"
            className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
          >
            Answer now
          </a>
        </div>
      ) : null}
      {clock && placements.length > 0 ? (
        // A full page load: the hours page is the one allowed to ask for the phone's location.
        <a
          href="/dashboard/coach/timesheets"
          className="inline-flex min-h-11 items-center justify-self-start rounded-full bg-brand px-5 text-sm font-semibold text-ink"
        >
          Clock in or out
        </a>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Hours entries" value={String(timesheets.length)} />
        <Stat label="Upcoming shifts" value={String(shifts.filter((shift) => shift.status === "SCHEDULED").length)} />
        <Stat label="Clubs" value={String(placements.length)} />
      </div>
      {placements.length === 0 ? (
        <EmptyState title="No club assignment yet" body="When Trivium Sports places you at a club, it will show here with your shifts and hours." />
      ) : (
        <section aria-labelledby="my-clubs" className="grid gap-3">
          <h2 id="my-clubs" className="text-base font-semibold text-ink">
            My clubs
          </h2>
          <PlacementList
            rows={placements.map((placement) => ({ ...placement, title: placement.organizationName ?? "Club" }))}
            empty="No clubs yet."
          />
        </section>
      )}
    </DashboardPage>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
