import { ClockCard, type ClockPlacementOption } from "@/components/saas/clock-card";
import { CoachEntryActions } from "@/components/saas/coach-entry-actions";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { FlagBadges } from "@/components/saas/flag-badges";
import { ResolveQueryForm } from "@/components/saas/resolve-query-form";
import { ReviewThread } from "@/components/saas/review-thread";
import { TimedEntryForm, type TimedPlacementOption } from "@/components/saas/timed-entry-form";
import { SubmitTimesheetButton, TimesheetForm, type TimesheetTarget } from "@/components/saas/timesheet-form";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { ClockSession, CoachVenue, LocationConsent, Organization, Placement, Timesheet } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { coachAnswered, needsClubReply, needsCoachReply } from "@/lib/saas/review-thread";
import { describeHours } from "@/lib/saas/time-format";

export const metadata = pageMetadata("/dashboard/coach/timesheets");

function isActive(placement: Placement, today: string): boolean {
  if (placement.status && placement.status !== "ACTIVE") return false;
  if (placement.startsOn && placement.startsOn > today) return false;
  if (placement.endsOn && placement.endsOn < today) return false;
  return true;
}

const STATUS_TEXT: Record<Timesheet["status"], string> = {
  DRAFT: "Draft",
  SUBMITTED: "Waiting for the club",
  APPROVED: "Approved",
  REJECTED: "Sent back",
  LOCKED: "Invoiced",
  DISPUTED: "Disputed, with Trivium",
  WITHDRAWN: "Withdrawn",
};

/** Trivium's question is with the club: the coach has nothing to do, but may dispute. */
function statusText(row: Timesheet): string {
  if (needsClubReply(row)) {
    return coachAnswered(row)
      ? "You answered. Your club sends it back to Trivium"
      : "Trivium asked your club about this entry. Nothing for you to do now";
  }
  return row.turn === "TRIVIUM" ? "Waiting for Trivium" : (STATUS_TEXT[row.status] ?? row.status);
}

export default async function CoachTimesheetsPage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string; qr?: string }>;
}) {
  const me = await requirePage("/dashboard/coach/timesheets");
  const timed = me.features?.timeTimedEntries === true;
  const clock = timed && me.features?.timeClock === true;
  const queries = me.features?.timeQueries === true;
  const workflow = me.features?.timeReviewWorkflow === true;
  const { venue: qrVenue, qr: qrToken } = await searchParams;
  const [timesheetsRes, placementsRes, orgsRes, venuesRes, clockRes, consentRes] = await Promise.all([
    springFetch("/api/v1/me/timesheets/search?size=100"),
    springFetch("/api/v1/me/placements"),
    springFetch("/api/v1/organizations"),
    timed ? springFetch("/api/v1/me/locations") : Promise.resolve(null),
    clock ? springFetch("/api/v1/me/clock/current") : Promise.resolve(null),
    clock && me.features?.timeLocationCheck ? springFetch("/api/v1/me/location-consent") : Promise.resolve(null),
  ]);
  const currentClock = clockRes?.ok && clockRes.status !== 204 ? await readJson<ClockSession>(clockRes) : null;
  let loadFailed: number | null = null;
  const consent = consentRes?.ok ? await readJson<LocationConsent>(consentRes) : null;
  loadFailed ??= failedStatus(consentRes);
  const timesheets = timesheetsRes.ok ? (await readJson<{ content: Timesheet[] }>(timesheetsRes)).content : [];
  const placements = placementsRes.ok ? await readJson<Placement[]>(placementsRes) : [];
  loadFailed ??= failedStatus(placementsRes);
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  loadFailed ??= failedStatus(orgsRes);
  const venues = venuesRes?.ok ? await readJson<CoachVenue[]>(venuesRes) : [];
  loadFailed ??= failedStatus(venuesRes);
  const venueName = new Map(venues.map((venue) => [venue.locationId, venue.name]));

  const today = new Date().toISOString().slice(0, 10);
  const placementTargets: TimesheetTarget[] = placements
    .filter((placement) => isActive(placement, today))
    .map((placement) => ({
      key: `placement:${placement.id}`,
      organizationId: placement.organizationId,
      placementId: placement.id,
      label: placement.organizationName ?? orgs.find((org) => org.id === placement.organizationId)?.name ?? "Club placement",
    }));
  // Legacy fallback while the API does not yet require a placement: clubs the coach belongs to.
  const targets: TimesheetTarget[] =
    placementTargets.length > 0
      ? placementTargets
      : orgs.map((org) => ({ key: `org:${org.id}`, organizationId: org.id, label: org.name }));
  const clubName = new Map<string, string>();
  for (const target of targets) clubName.set(target.organizationId, target.label);
  // Timed entries need a real placement; ended placements stay listed while their end date allows hours.
  const timedOptions: TimedPlacementOption[] = placements
    .filter((placement) => venues.some((venue) => venue.placementId === placement.id) || placement.status === "ACTIVE")
    .map((placement) => ({
      placementId: placement.id,
      organizationId: placement.organizationId,
      label: placementTargets.find((target) => target.placementId === placement.id)?.label
        ?? placement.organizationName
        ?? orgs.find((org) => org.id === placement.organizationId)?.name
        ?? "Club placement",
    }));

  const clockPlacements: ClockPlacementOption[] = timedOptions.map((option) => ({
    placementId: option.placementId,
    label: option.label,
  }));
  const qr = qrVenue && qrToken ? { venueId: qrVenue, token: qrToken } : null;

  const queried = queries ? timesheets.filter(needsCoachReply) : [];
  const others = queries ? timesheets.filter((row) => !needsCoachReply(row)) : timesheets;

  return (
    <DashboardPage title="Hours">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      {queried.length > 0 ? (
        <section aria-labelledby="needs-reply" className="grid gap-3">
          <h2 id="needs-reply" className="text-lg font-semibold">
            Needs your reply ({queried.length})
          </h2>
          <ul className="grid gap-3">
            {queried.map((row) => (
              // The version starts the form afresh when the entry changes.
              <li key={`${row.id}-${row.version}`} className="grid gap-3 rounded-2xl border border-brand bg-white p-4">
                <div>
                  <p className="font-medium">{describeHours(row)}</p>
                  <p className="text-sm text-ink-muted">
                    {[clubName.get(row.organizationId), row.locationId ? venueName.get(row.locationId) : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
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
          <TimedEntryForm placements={timedOptions} venues={venues} />
        ) : (
          <EmptyState title="No placement to log hours against" body="Hours can be saved once you are placed with a club." />
        )
      ) : targets.length > 0 ? (
        <TimesheetForm targets={targets} />
      ) : (
        <EmptyState title="No club to log hours against" body="Hours can be saved once you are placed with a club." />
      )}
      {!timesheetsRes.ok ? (
        <LoadError what="your hours" status={timesheetsRes.status} />
      ) : others.length === 0 && queried.length > 0 ? null : others.length === 0 ? (
        <EmptyState title="No hour entries" body="Save a draft, then submit for club review." />
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {others.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-medium">{describeHours(row)}</p>
                <p className="text-sm text-ink-muted">
                  {clubName.get(row.organizationId) ? `${clubName.get(row.organizationId)} · ` : ""}
                  {row.locationId && venueName.get(row.locationId) ? `${venueName.get(row.locationId)} · ` : ""}
                  {statusText(row)}
                  {row.entryKind === "CLOCK" ? " · clocked" : ""}
                </p>
                <FlagBadges flags={row.flags} />
                {row.status === "REJECTED" && row.rejectionReason && !needsClubReply(row) ? (
                  <p className="text-sm text-red-700">Sent back: {row.rejectionReason}</p>
                ) : null}
                {needsClubReply(row) && row.reviewNote ? (
                  <p className="text-sm">Trivium&apos;s note: {row.reviewNote}</p>
                ) : null}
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
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}
