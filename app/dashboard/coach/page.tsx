import { AttentionList, type AttentionItem } from "@/components/saas/attention-list";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { PageLink } from "@/components/saas/page-link";
import { PlacementList } from "@/components/saas/placement-list";
import { ShiftList } from "@/components/saas/shift-list";
import { StatCard } from "@/components/saas/stat-card";
import { StatusBadge } from "@/components/saas/status-badge";
import { failedStatus, readJson, requirePage, springFetch } from "@/lib/api/server";
import type { ClockSession, CoachEarnings, Placement, Shift, Timesheet, VisaSnapshot } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { coachHoursBadge, expiresSoon, expiryBadge, expiryDates, newestFirst, splitShifts } from "@/lib/saas/coach-hours";
import { formatMinor } from "@/lib/saas/money";
import { needsCoachReply } from "@/lib/saas/review-thread";
import { payoutBadge } from "@/lib/saas/status";
import { describeHours, formatDate, formatDateRange, formatDuration, formatInZone } from "@/lib/saas/time-format";
import { primaryButton, textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/coach");

const HOURS = "/dashboard/coach/timesheets";
const SHOWN = 3;

async function read<T>(response: Response | null): Promise<T | null> {
  return response?.ok && response.status !== 204 ? readJson<T>(response) : null;
}

export default async function CoachHomePage() {
  const me = await requirePage("/dashboard/coach");
  const clock = me.features?.timeTimedEntries === true && me.features?.timeClock === true;
  const responses = await Promise.all([
    springFetch("/api/v1/me/timesheets"),
    springFetch("/api/v1/me/shifts"),
    springFetch("/api/v1/me/placements"),
    springFetch("/api/v1/me/visa-snapshot"),
    clock ? springFetch("/api/v1/me/clock/current") : null,
    me.features?.payLedger === true ? springFetch("/api/v1/me/earnings") : null,
  ]);
  const [timesheetsRes, shiftsRes, placementsRes, visaRes, clockRes, earningsRes] = responses;
  const failed = responses.map(failedStatus).find((status) => status !== null) ?? null;
  const hours = newestFirst((await read<Timesheet[]>(timesheetsRes)) ?? []);
  const { upcoming } = splitShifts((await read<Shift[]>(shiftsRes)) ?? [], new Date());
  const scheduled = upcoming.filter((shift) => shift.status === "SCHEDULED");
  const placements = (await read<Placement[]>(placementsRes)) ?? [];
  const visa = await read<VisaSnapshot>(visaRes);
  const running = await read<ClockSession>(clockRes);
  const payment = (await read<CoachEarnings>(earningsRes))?.payouts[0];
  const clubName = new Map(placements.map((placement) => [placement.organizationId, placement.organizationName ?? "Club"]));

  const waiting = hours.filter((row) => row.status === "SUBMITTED");
  const attention = attentionItems({ hours, visa, running, queries: me.features?.timeQueries === true });

  return (
    <DashboardPage
      title="Home"
      description="Your next shifts, your hours, and anything waiting for you."
      actions={
        placements.length > 0 ? (
          <PageLink href={HOURS} className={primaryButton}>
            {clock ? (running ? "Clock out" : "Clock in or add hours") : "Add hours"}
          </PageLink>
        ) : null
      }
    >
      {failed ? <LoadError what="part of this page" status={failed} /> : null}
      <AttentionList items={attention} unsure={failed !== null} />
      <div className="grid gap-4 sm:grid-cols-3">
        {shiftsRes.ok ? <StatCard label="Upcoming shifts" value={scheduled.length} href="/dashboard/coach/shifts" /> : null}
        {timesheetsRes.ok ? (
          <StatCard
            label="Hours waiting for approval"
            value={formatDuration(waiting.reduce((sum, row) => sum + row.minutesWorked, 0))}
            href={`${HOURS}?view=review`}
          />
        ) : null}
        {payment ? (
          <StatCard
            label={`Latest payment, ${formatDateRange(payment.periodStartsOn, payment.periodEndsOn)}`}
            value={formatMinor(payment.amountMinor, payment.currency)}
            href="/dashboard/coach/pay"
            note={<StatusBadge {...payoutBadge(payment)} />}
          />
        ) : null}
      </div>
      {shiftsRes.ok ? (
        <section aria-labelledby="next-shifts" className="grid gap-3">
          <Heading id="next-shifts" text="Next shifts" href="/dashboard/coach/shifts" link="All shifts" />
          {scheduled.length === 0 ? (
            <EmptyState title="No upcoming shifts" body="When your club schedules you, the shift shows here." />
          ) : (
            <ShiftList shifts={scheduled.slice(0, SHOWN)} clubName={clubName} />
          )}
        </section>
      ) : null}
      {hours.length > 0 ? (
        <section aria-labelledby="recent-hours" className="grid gap-3">
          <Heading id="recent-hours" text="Recent hours" href={HOURS} link="All hours" />
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {hours.slice(0, SHOWN).map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span className="font-medium">{describeHours(row)}</span>
                <StatusBadge {...coachHoursBadge(row)} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {placementsRes.ok ? (
        placements.length === 0 ? (
          <EmptyState
            title="No club assignment yet"
            body="When Trivium Sports places you at a club, it will show here with your shifts and hours."
          />
        ) : (
          <section aria-labelledby="my-clubs" className="grid gap-3">
            <h2 id="my-clubs" className="text-lg font-semibold">
              My clubs
            </h2>
            <PlacementList
              rows={placements.map((placement) => ({ ...placement, title: placement.organizationName ?? "Club" }))}
              empty="No clubs yet."
            />
          </section>
        )
      ) : null}
    </DashboardPage>
  );
}

function Heading({ id, text, href, link }: { id: string; text: string; href: string; link: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id={id} className="text-lg font-semibold">
        {text}
      </h2>
      <PageLink href={href} className={`inline-flex min-h-11 items-center text-sm ${textLink}`}>
        {link}
      </PageLink>
    </div>
  );
}

/** Most urgent first: a clock still running, questions, sent-back hours, drafts, then papers that run out. */
function attentionItems({
  hours,
  visa,
  running,
  queries,
}: {
  hours: Timesheet[];
  visa: VisaSnapshot | null;
  running: ClockSession | null;
  queries: boolean;
}): AttentionItem[] {
  const items: AttentionItem[] = [];
  if (running && running.status !== "CLOSED") {
    items.push({
      key: "clock",
      title: running.status === "OPEN" ? "You are clocked in" : "Your clock was left running",
      detail: `${running.locationName ?? "Your venue"}, since ${formatInZone(running.startedAt, running.timeZone)}`,
      href: HOURS,
      action: running.status === "OPEN" ? "Clock out" : "Enter end time",
    });
  }
  const sentBack = hours.filter(needsCoachReply).length;
  if (sentBack > 0) {
    items.push({
      key: "sent-back",
      title: queries
        ? `${sentBack} ${sentBack === 1 ? "entry needs" : "entries need"} your reply`
        : `${sentBack} ${sentBack === 1 ? "entry was" : "entries were"} sent back`,
      detail: queries ? "You are paid for these hours only after you answer and they are approved." : "Check the reason, then submit again.",
      href: queries ? `${HOURS}#needs-reply` : `${HOURS}?view=sent-back`,
      action: queries ? "Answer now" : "Review",
    });
  }
  const drafts = hours.filter((row) => row.status === "DRAFT");
  if (drafts.length > 0) {
    items.push({
      key: "drafts",
      title: `${drafts.length} ${drafts.length === 1 ? "draft" : "drafts"} not submitted`,
      detail: `${formatDuration(drafts.reduce((sum, row) => sum + row.minutesWorked, 0))} your club cannot approve yet.`,
      href: `${HOURS}?view=drafts`,
      action: "Review and submit",
    });
  }
  for (const date of expiryDates(visa, new Date().toISOString().slice(0, 10))) {
    if (!expiresSoon(date) || !date.date) continue;
    items.push({
      key: date.key,
      title: date.label,
      detail: `${date.days !== null && date.days < 0 ? "Expired on" : "Expires on"} ${formatDate(date.date)}`,
      badge: expiryBadge(date.days),
      href: "/dashboard/coach/compliance",
      action: "Update",
    });
  }
  return items;
}
