import Link from "next/link";
import { ClubHoursList } from "@/components/saas/club-hours-list";
import { ClubSwitcher } from "@/components/saas/club-switcher";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { Disclosure } from "@/components/saas/disclosure";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { LoadError } from "@/components/saas/load-error";
import { NoClub } from "@/components/saas/no-club";
import { Pager } from "@/components/saas/pager";
import { loadJson, requirePage } from "@/lib/api/server";
import type { PageResponse, Timesheet, Venue } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { hoursStatusLabel } from "@/lib/saas/club-hours";
import { chooseClub } from "@/lib/saas/club-page";
import { serverSlice, withQuery } from "@/lib/saas/paging";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/club/timesheets");

const PATH = "/dashboard/club/timesheets";
const PAGE_SIZE = 25;
const STATUSES = ["SUBMITTED", "APPROVED", "REJECTED", "DISPUTED", "LOCKED", "DRAFT", "WITHDRAWN"] as const;
const inputLook = "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base";

type Filters = { org?: string; status?: string; venue?: string; from?: string; to?: string; page?: string };

function dateOr(value: string | undefined): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

export default async function ClubTimesheetsPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const me = await requirePage("/dashboard/club/timesheets");
  const queries = me.features?.timeQueries === true;
  const params = await searchParams;
  const { clubs, club, failed } = await chooseClub(me, "/dashboard/club/timesheets", params.org);
  if (!club) return <NoClub title="Hours" failed={failed} />;

  const status = STATUSES.find((value) => value === params.status);
  // Not a status of its own: submitted entries where the coach answered a question.
  const answered = queries && params.status === "ANSWERED";
  // Sent back by Trivium and not answered yet.
  const needsReply = queries && params.status === "NEEDS_REPLY";
  const chosen = answered || needsReply ? params.status : status;
  const filters = { org: club.id, status: chosen, venue: params.venue, from: dateOr(params.from), to: dateOr(params.to) };
  const page = Math.max(0, Number.parseInt(params.page ?? "0", 10) || 0);
  const search = `/api/v1/organizations/${club.id}/timesheets/search`;

  const [result, venues, asked] = await Promise.all([
    loadJson<PageResponse<Timesheet>>(
      withQuery(search, {
        page,
        size: PAGE_SIZE,
        status,
        answered: answered ? "true" : undefined,
        needsReply: needsReply ? "true" : undefined,
        locationId: filters.venue,
        from: filters.from,
        to: filters.to,
      }),
    ),
    loadJson<Venue[]>(`/api/v1/organizations/${club.id}/locations`),
    queries ? loadJson<PageResponse<Timesheet>>(`${search}?needsReply=true&size=1`) : null,
  ]);
  const venueList = venues.ok ? venues.data : [];
  const partFailed = [venues, asked].find((part) => part?.ok === false);
  const narrowed = Boolean(filters.venue || filters.from || filters.to);
  // A status without a button of its own: show where it is set.
  const inMoreFilters = Boolean(chosen) && !["SUBMITTED", "NEEDS_REPLY", "APPROVED"].includes(String(chosen));
  const view = (next: string | undefined) => withQuery(PATH, { ...filters, status: next });
  const slice = result.ok ? serverSlice(result.data) : null;

  return (
    <DashboardPage title="Hours" description={`Check and approve the hours coaches worked at ${club.name}.`}>
      <ClubSwitcher clubs={clubs} current={club.id} path={PATH} />
      {partFailed && !partFailed.ok ? <LoadError what="part of this page" status={partFailed.status} /> : null}
      <FilterLinks
        label="Which hours"
        links={[
          { href: view(undefined), label: "All", active: !chosen },
          { href: view("SUBMITTED"), label: "Waiting for approval", active: chosen === "SUBMITTED" },
          ...(queries
            ? [
                {
                  href: view("NEEDS_REPLY"),
                  label: "Needs your reply",
                  count: asked?.ok ? asked.data.totalElements : undefined,
                  active: needsReply,
                },
              ]
            : []),
          { href: view("APPROVED"), label: "Approved", active: chosen === "APPROVED" },
        ]}
      />
      <Disclosure label="More filters" open={narrowed || inMoreFilters}>
        <form action={PATH} className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
          <input type="hidden" name="org" value={club.id} />
          <label className="text-sm font-medium">
            Status
            <select key={chosen ?? ""} name="status" defaultValue={chosen ?? ""} className={inputLook}>
              <option value="">All</option>
              {queries ? <option value="NEEDS_REPLY">Needs your reply</option> : null}
              {queries ? <option value="ANSWERED">Answered by the coach</option> : null}
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {hoursStatusLabel(value)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Venue
            <select key={filters.venue ?? ""} name="venue" defaultValue={filters.venue ?? ""} className={inputLook}>
              <option value="">All</option>
              {venueList.map((venue) => (
                <option key={venue.id} value={venue.id}>
                  {venue.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            From
            <input key={filters.from ?? ""} name="from" type="date" defaultValue={filters.from ?? ""} className={inputLook} />
          </label>
          <label className="text-sm font-medium">
            To
            <input key={filters.to ?? ""} name="to" type="date" defaultValue={filters.to ?? ""} className={inputLook} />
          </label>
          <div className="flex items-end gap-2">
            <button type="submit" className={primaryButton}>
              Filter
            </button>
            {chosen || narrowed ? (
              <Link href={withQuery(PATH, { org: club.id })} className={outlineButton}>
                Clear
              </Link>
            ) : null}
          </div>
        </form>
      </Disclosure>

      {!result.ok ? (
        <LoadError what="hours" status={result.status} />
      ) : result.data.content.length === 0 ? (
        chosen || narrowed ? (
          <EmptyState title="No hours match these filters" body="Try a wider date range or another status." />
        ) : (
          <EmptyState title="No hours yet" body="When a coach submits hours, they show here for you to approve." />
        )
      ) : (
        <ClubHoursList
          key={JSON.stringify([filters, page])}
          organizationId={club.id}
          rows={result.data.content}
          venueNames={Object.fromEntries(venueList.map((venue) => [venue.id, venue.name]))}
          queries={queries}
        />
      )}
      {slice ? (
        // The address counts pages from 0, as it always has here.
        <Pager slice={slice} label="Pages of hours" href={(next) => withQuery(PATH, { ...filters, page: next > 1 ? next - 1 : undefined })} />
      ) : null}
    </DashboardPage>
  );
}
