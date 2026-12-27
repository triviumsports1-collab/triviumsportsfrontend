import { ClockCard, type ClockPlacementOption } from "@/components/saas/clock-card";
import { CoachEntryActions } from "@/components/saas/coach-entry-actions";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { FlagBadges } from "@/components/saas/flag-badges";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { ResolveQueryForm } from "@/components/saas/resolve-query-form";
import { ReviewThread } from "@/components/saas/review-thread";
import { StatusBadge } from "@/components/saas/status-badge";
import { TimedEntryForm, type TimedPlacementOption } from "@/components/saas/timed-entry-form";
import { SubmitTimesheetButton, TimesheetForm, type TimesheetTarget } from "@/components/saas/timesheet-form";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { ClockSession, CoachVenue, LocationConsent, Organization, Placement, Timesheet } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import {
  coachHoursBadge,
  coachHoursNote,
  HOURS_VIEW_LABEL,
  HOURS_VIEWS,
  hoursView,
  newestFirst,
  readHoursView,
} from "@/lib/saas/coach-hours";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { needsClubReply, needsCoachReply } from "@/lib/saas/review-thread";
import { describeHours } from "@/lib/saas/time-format";

export const metadata = pageMetadata("/dashboard/coach/timesheets");

const PATH = "/dashboard/coach/timesheets";
const PAGE_SIZE = 25;

function isActive(placement: Placement, today: string): boolean {
  if (placement.status && placement.status !== "ACTIVE") return false;
  if (placement.startsOn && placement.startsOn > today) return false;
  if (placement.endsOn && placement.endsOn < today) return false;
  return true;
}

type Query = { venue?: string; qr?: string; view?: string | string[]; page?: string | string[] };

export default async function CoachTimesheetsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const me = await requirePage("/dashboard/coach/timesheets");
  const timed = me.features?.timeTimedEntries === true;
  const clock = timed && me.features?.timeClock === true;
  const queries = me.features?.timeQueries === true;
  const workflow = me.features?.timeReviewWorkflow === true;
  const { venue: qrVenue, qr: qrToken, view: wantedView, page: wantedPage } = await searchParams;
  const [timesheetsRes, placementsRes, orgsRes, venuesRes, clockRes, consentRes] = await Promise.all([
    // The complete list: a question on an old entry has to show however many entries came after it.
    springFetch("/api/v1/me/timesheets"),
    springFetch("/api/v1/me/placements"),
    springFetch("/api/v1/organizations"),
    timed ? springFetch("/api/v1/me/locations") : null,
    clock ? springFetch("/api/v1/me/clock/current") : null,
    clock && me.features?.timeLocationCheck ? springFetch("/api/v1/me/location-consent") : null,
  ]);
  const currentClock = clockRes?.ok && clockRes.status !== 204 ? await readJson<ClockSession>(clockRes) : null;
  const loadFailed =
    [placementsRes, orgsRes, venuesRes, clockRes, consentRes].map(failedStatus).find((status) => status !== null) ?? null;
  const consent = consentRes?.ok ? await readJson<LocationConsent>(consentRes) : null;
  const timesheets = timesheetsRes.ok ? newestFirst(await readJson<Timesheet[]>(timesheetsRes)) : [];
  const placements = placementsRes.ok ? await readJson<Placement[]>(placementsRes) : [];
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  const venues = venuesRes?.ok ? await readJson<CoachVenue[]>(venuesRes) : [];
  const venueName = new Map(venues.map((venue) => [venue.locationId, venue.name]));

  const today = new Date().toISOString().slice(0, 10);
  const labelOf = (placement: Placement) =>
    placement.organizationName ?? orgs.find((org) => org.id === placement.organizationId)?.name ?? "Club placement";
  const placementTargets: TimesheetTarget[] = placements
    .filter((placement) => isActive(placement, today))
    .map((placement) => ({
      key: `placement:${placement.id}`,
      organizationId: placement.organizationId,
      placementId: placement.id,
      label: labelOf(placement),
    }));
  // Legacy fallback while the API does not yet require a placement: clubs the coach belongs to.
  const targets: TimesheetTarget[] =
    placementTargets.length > 0
      ? placementTargets
      : orgs.map((org) => ({ key: `org:${org.id}`, organizationId: org.id, label: org.name }));
  const clubName = new Map<string, string>(orgs.map((org) => [org.id, org.name]));
  for (const placement of placements) clubName.set(placement.organizationId, labelOf(placement));
  // Timed entries need a real placement; ended placements stay listed while their end date allows hours.
  const timedOptions: TimedPlacementOption[] = placements
    .filter((placement) => venues.some((venue) => venue.placementId === placement.id) || placement.status === "ACTIVE")
    .map((placement) => ({
      placementId: placement.id,
      organizationId: placement.organizationId,
      label: labelOf(placement),
    }));

  const clockPlacements: ClockPlacementOption[] = timedOptions.map((option) => ({
    placementId: option.placementId,
    label: option.label,
  }));
  const qr = qrVenue && qrToken ? { venueId: qrVenue, token: qrToken } : null;
  const canClock = clock && (currentClock !== null || venues.some((venue) => venue.clockEnabled));

  const queried = queries ? timesheets.filter(needsCoachReply) : [];
  const listed = queries ? timesheets.filter((row) => !needsCoachReply(row)) : timesheets;
  const view = readHoursView(wantedView);
  const shown = view === "all" ? listed : listed.filter((row) => hoursView(row) === view);
  const slice = slicePage(shown, wantedPage, PAGE_SIZE);
  const count = (key: (typeof HOURS_VIEWS)[number]) =>
    key === "all" ? listed.length : listed.filter((row) => hoursView(row) === key).length;
  const where = (row: Timesheet) =>
    [
      clubName.get(row.organizationId),
      row.locationId ? venueName.get(row.locationId) : null,
      row.entryKind === "CLOCK" ? "clocked" : null,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <DashboardPage title="Hours" description="Save your hours as a draft, check them, then submit them to your club.">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      {queried.length > 0 ? (
        <section aria-labelledby="needs-reply" className="grid gap-3">
          <h2 id="needs-reply" className="scroll-mt-20 text-lg font-semibold">
            Needs your reply ({queried.length})
          </h2>
          <ul className="grid gap-3">
            {queried.map((row) => (
              // The version starts the form afresh when the entry changes.
              <li key={`${row.id}-${row.version}`} className="grid gap-3 rounded-2xl border border-brand bg-white p-4">
                <div>
                  <p className="font-medium">{describeHours(row)}</p>
                  <p className="text-sm text-ink-muted">{where(row)}</p>
                  <FlagBadges flags={row.flags} />
                </div>
                {row.reviewThread?.length ? (
                  <ReviewThread thread={row.reviewThread} viewer="COACH" />
                ) : (
                  <p className="text-sm">The club asked: {row.rejectionReason ?? "No reason was given."}</p>
                )}
                {row.reviewMode === "ON_BEHALF" && row.reviewNote ? (
                  <p className="text-sm">Trivium&apos;s note: {row.reviewNote}</p>
                ) : null}
                <ResolveQueryForm timesheet={row} />
                {workflow ? <CoachEntryActions timesheet={row} /> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {clock ? (
        <ClockCard
          placements={clockPlacements}
          venues={venues}
          current={currentClock}
          consent={consent}
          qr={qr}
          userId={me.publicId}
          offline={me.features?.timeOfflineClock === true}
        />
      ) : null}
      {timed ? (
        timedOptions.length > 0 ? (
          <AddHours folded={canClock}>
            <TimedEntryForm placements={timedOptions} venues={venues} />
          </AddHours>
        ) : placementsRes.ok ? (
          <EmptyState title="No placement to log hours against" body="Hours can be saved once you are placed with a club." />
        ) : null
      ) : targets.length > 0 ? (
        <AddHours folded={false}>
          <TimesheetForm targets={targets} />
        </AddHours>
      ) : placementsRes.ok && orgsRes.ok ? (
        <EmptyState title="No club to log hours against" body="Hours can be saved once you are placed with a club." />
      ) : null}
      <section aria-labelledby="my-hours" className="grid gap-3">
        <h2 id="my-hours" className="text-lg font-semibold">
          Your hours
        </h2>
        {!timesheetsRes.ok ? (
          <LoadError what="your hours" status={timesheetsRes.status} />
        ) : (
          <>
            {listed.length > 0 ? (
              <FilterLinks
                label="Which hours"
                links={HOURS_VIEWS.filter((key) => key === "all" || key === view || count(key) > 0).map((key) => ({
                  href: withQuery(PATH, { view: key === "all" ? undefined : key }),
                  label: HOURS_VIEW_LABEL[key],
                  count: count(key),
                  active: key === view,
                }))}
              />
            ) : null}
            {listed.length === 0 ? (
              queried.length > 0 ? null : (
                <EmptyState title="No hours yet" body="Hours you save show here as drafts. Submit them so your club can approve them." />
              )
            ) : slice.total === 0 ? (
              <EmptyState title="Nothing here" body={`You have no hours under “${HOURS_VIEW_LABEL[view]}”.`} />
            ) : (
              <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
                {slice.items.map((row) => (
                  <Entry key={row.id} row={row} where={where(row)} workflow={workflow} />
                ))}
              </ul>
            )}
            <Pager
              slice={slice}
              label="Pages of hours"
              href={(next) =>
                withQuery(PATH, { view: view === "all" ? undefined : view, page: next > 1 ? next : undefined })
              }
            />
          </>
        )}
      </section>
    </DashboardPage>
  );
}

/** Typing hours by hand. Folded away where the coach can use the clock instead. */
function AddHours({ folded, children }: { folded: boolean; children: React.ReactNode }) {
  if (!folded) {
    return (
      <section aria-labelledby="add-hours" className="grid gap-3">
        <h2 id="add-hours" className="text-lg font-semibold">
          Add hours
        </h2>
        {children}
      </section>
    );
  }
  return (
    <details className="group">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium hover:border-brand">
        <span aria-hidden="true" className="transition-transform group-open:rotate-90 motion-reduce:transition-none">
          ›
        </span>
        Add hours by hand
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

function Entry({ row, where, workflow }: { row: Timesheet; where: string; workflow: boolean }) {
  const note = coachHoursNote(row);
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="font-medium">{describeHours(row)}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <StatusBadge {...coachHoursBadge(row)} />
          {where}
        </p>
        {note ? <p className="mt-1 text-sm">{note}</p> : null}
        <FlagBadges flags={row.flags} />
        {row.status === "REJECTED" && row.rejectionReason && !needsClubReply(row) ? (
          <p className="mt-1 text-sm text-red-700">Reason: {row.rejectionReason}</p>
        ) : null}
        {needsClubReply(row) && row.reviewNote ? <p className="mt-1 text-sm">Trivium&apos;s note: {row.reviewNote}</p> : null}
      </div>
      <div className="flex flex-wrap items-start gap-2">
        {row.status === "DISPUTED" || needsClubReply(row) ? null : <SubmitTimesheetButton timesheet={row} />}
        {workflow ? <CoachEntryActions timesheet={row} /> : null}
      </div>
      {row.reviewThread?.length ? (
        <details className="w-full text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium">Questions and answers</summary>
          <ReviewThread thread={row.reviewThread} viewer="COACH" />
        </details>
      ) : null}
    </li>
  );
}
