import Link from "next/link";
import { ClubHoursList } from "@/components/saas/club-hours-list";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { NeedsReplyBanner } from "@/components/saas/needs-reply-banner";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requirePage, springFetch, failedStatus } from "@/lib/api/server";
import type { Organization, PageResponse, Timesheet, Venue } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/club/timesheets");

const PAGE_SIZE = 25;
const STATUSES = ["SUBMITTED", "APPROVED", "REJECTED", "DISPUTED", "LOCKED", "DRAFT", "WITHDRAWN"] as const;

type Filters = {
  org?: string;
  status?: string;
  venue?: string;
  from?: string;
  to?: string;
  page?: string;
};

function isDate(value: string | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function hrefWith(filters: Filters, change: Partial<Filters>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, ...change })) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/dashboard/club/timesheets?${query}` : "/dashboard/club/timesheets";
}

export default async function ClubTimesheetsPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const me = await requirePage("/dashboard/club/timesheets");
  const queries = me.features?.timeQueries === true;
  const filters = await searchParams;
  const orgsRes = await springFetch("/api/v1/organizations");
  let loadFailed: number | null = null;
  const orgs = orgsRes.ok ? await readJson<Organization[]>(orgsRes) : [];
  loadFailed ??= failedStatus(orgsRes);
  const org = orgs.find((candidate) => candidate.id === filters.org) ?? orgs[0];
  if (!org) {
    return (
      <DashboardPage title="Hours to review">
        {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
        <EmptyState title="No club" body="Hours appear after your club profile exists." />
      </DashboardPage>
    );
  }

  const status = STATUSES.find((value) => value === filters.status);
  // Not a status of its own: submitted entries where the coach answered a question.
  const answered = queries && filters.status === "ANSWERED";
  // Sent back by Trivium and not answered yet.
  const needsReply = queries && filters.status === "NEEDS_REPLY";
  const page = Math.max(0, Number.parseInt(filters.page ?? "0", 10) || 0);
  const query = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
  if (status) query.set("status", status);
  if (answered) query.set("answered", "true");
  if (needsReply) query.set("needsReply", "true");
  if (filters.venue) query.set("locationId", filters.venue);
  if (isDate(filters.from)) query.set("from", filters.from);
  if (isDate(filters.to)) query.set("to", filters.to);

  const [response, venuesRes, needsReplyRes] = await Promise.all([
    springFetch(`/api/v1/organizations/${org.id}/timesheets/search?${query.toString()}`),
    springFetch(`/api/v1/organizations/${org.id}/locations`),
    queries ? springFetch(`/api/v1/organizations/${org.id}/timesheets/search?needsReply=true&size=1`) : null,
  ]);
  const result = response.ok
    ? await readJson<PageResponse<Timesheet>>(response)
    : { content: [], page: 0, size: PAGE_SIZE, totalElements: 0 };
  const venues = venuesRes.ok ? await readJson<Venue[]>(venuesRes) : [];
  loadFailed ??= failedStatus(venuesRes);
  const waiting = needsReplyRes?.ok ? (await readJson<PageResponse<Timesheet>>(needsReplyRes)).totalElements : 0;
  loadFailed ??= failedStatus(needsReplyRes);
  const venueNames = Object.fromEntries(venues.map((venue) => [venue.id, venue.name]));
  const current: Filters = { ...filters, org: org.id };
  const lastPage = Math.max(0, Math.ceil(result.totalElements / PAGE_SIZE) - 1);
  const filtered = Boolean(status || answered || needsReply || filters.venue || filters.from || filters.to);

  return (
    <DashboardPage title="Hours to review">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      {orgs.length > 1 ? (
        <nav aria-label="Choose club" className="flex flex-wrap gap-2">
          {orgs.map((candidate) => (
            <Link
              key={candidate.id}
              href={`/dashboard/club/timesheets?org=${candidate.id}`}
              aria-current={candidate.id === org.id ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${
                candidate.id === org.id ? "border-brand bg-brand text-ink" : "border-line bg-white"
              }`}
            >
              {candidate.name}
            </Link>
          ))}
        </nav>
      ) : null}

      {waiting > 0 && !needsReply ? (
        <NeedsReplyBanner count={waiting} href={`/dashboard/club/timesheets?org=${org.id}&status=NEEDS_REPLY`} />
      ) : null}

      <form
        action="/dashboard/club/timesheets"
        className="grid gap-3 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <input type="hidden" name="org" value={org.id} />
        <label className="text-sm font-medium">
          Status
          <select
            name="status"
            defaultValue={answered ? "ANSWERED" : needsReply ? "NEEDS_REPLY" : (status ?? "")}
            className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3"
          >
            <option value="">All</option>
            {queries ? <option value="NEEDS_REPLY">Needs your reply</option> : null}
            {queries ? <option value="ANSWERED">Answered by coach</option> : null}
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {value.charAt(0) + value.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Venue
          <select
            name="venue"
            defaultValue={filters.venue ?? ""}
            className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3"
          >
            <option value="">All</option>
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          From
          <input
            name="from"
            type="date"
            defaultValue={isDate(filters.from) ? filters.from : ""}
            className="mt-1 min-h-11 w-full rounded-xl border border-line px-3"
          />
        </label>
        <label className="text-sm font-medium">
          To
          <input
            name="to"
            type="date"
            defaultValue={isDate(filters.to) ? filters.to : ""}
            className="mt-1 min-h-11 w-full rounded-xl border border-line px-3"
          />
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-ink">
            Filter
          </button>
          {filtered ? (
            <Link
              href={`/dashboard/club/timesheets?org=${org.id}`}
              className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-medium"
            >
              Clear
            </Link>
          ) : null}
        </div>
      </form>

      {!response.ok ? (
        <LoadError what="hours" status={response.status} />
      ) : result.content.length === 0 ? (
        <EmptyState
          title={filtered ? "No hours match these filters" : "Nothing to review"}
          body={filtered ? "Try a wider date range or another status." : "Submitted coach hours will land here."}
        />
      ) : (
        <ClubHoursList organizationId={org.id} rows={result.content} venueNames={venueNames} queries={queries} />
      )}

      {lastPage > 0 ? (
        <nav aria-label="Pages" className="flex flex-wrap items-center gap-3 text-sm">
          {page > 0 ? (
            <Link
              href={hrefWith(current, { page: String(page - 1) })}
              className="inline-flex min-h-11 items-center rounded-full border border-line px-4 font-medium"
            >
              Previous
            </Link>
          ) : null}
          <span className="text-ink-muted">
            Page {page + 1} of {lastPage + 1} · {result.totalElements} entries
          </span>
          {page < lastPage ? (
            <Link
              href={hrefWith(current, { page: String(page + 1) })}
              className="inline-flex min-h-11 items-center rounded-full border border-line px-4 font-medium"
            >
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}
    </DashboardPage>
  );
}
