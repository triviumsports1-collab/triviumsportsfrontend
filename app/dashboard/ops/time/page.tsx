import Link from "next/link";
import { ClubDigestDraft } from "@/components/saas/club-digest-draft";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { OpsTimeQueue } from "@/components/saas/ops-time-queue";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requireRoles, springFetch, failedStatus } from "@/lib/api/server";
import type { PageResponse, TimeException } from "@/lib/api/types";
import { OPS_ROLES, TIME_DECIDER_ROLES } from "@/lib/auth/roles";
import { answeredBy } from "@/lib/saas/review-thread";

export const dynamic = "force-dynamic";

const HREF = "/dashboard/ops/time";
const PAGE_SIZE = 20;

export default async function OpsTimePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; page?: string; answered?: string }>;
}) {
  const me = await requireRoles(OPS_ROLES);
  if (!TIME_DECIDER_ROLES.includes(me.role)) {
    return (
      <DashboardPage title="Time">
        <EmptyState title="Not available for your role" body="The time queue is handled by Trivium operations." />
      </DashboardPage>
    );
  }
  const canDecide = me.features?.timeReviewWorkflow === true;
  const aiDrafts = me.features?.aiDrafts === true;
  const queries = me.features?.timeQueries === true;
  const filters = await searchParams;
  const showApproved = canDecide && filters.view === "approved";
  return (
    <DashboardPage title="Time" wide>
      {canDecide ? (
        <nav aria-label="Hours" className="flex flex-wrap gap-2">
          <Tab href={HREF} label="To review" active={!showApproved} />
          <Tab href={`${HREF}?view=approved`} label="Approved" active={showApproved} />
        </nav>
      ) : null}
      {showApproved ? (
        <ApprovedHours page={Math.max(0, Number.parseInt(filters.page ?? "0", 10) || 0)} />
      ) : (
        <HoursToReview
          canDecide={canDecide}
          aiDrafts={aiDrafts}
          queries={queries}
          answered={filters.answered === "CLUB" || filters.answered === "COACH" ? filters.answered : null}
        />
      )}
    </DashboardPage>
  );
}

function Tab({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${
        active ? "border-brand bg-brand text-ink" : "border-line bg-white"
      }`}
    >
      {label}
    </Link>
  );
}

async function HoursToReview({
  canDecide,
  aiDrafts,
  queries,
  answered,
}: {
  canDecide: boolean;
  aiDrafts: boolean;
  queries: boolean;
  answered: "CLUB" | "COACH" | null;
}) {
  const response = await springFetch("/api/v1/ops/time/exceptions");
  const loadFailed = failedStatus(response);
  const items = response.ok ? await readJson<TimeException[]>(response) : [];
  const answerer = (item: TimeException) => (item.entry ? answeredBy(item.entry) : null);
  const byClub = items.filter((item) => answerer(item) === "CLUB").length;
  const byCoach = items.filter((item) => answerer(item) === "COACH").length;
  const shown = answered ? items.filter((item) => answerer(item) === answered) : items;
  // An entry the club answered, or Trivium took back, waits for Trivium and not for the club.
  const isWaiting = (item: TimeException) => item.kind === "WAITING" && item.entry?.turn !== "TRIVIUM";
  const isAsked = (item: TimeException) => item.kind === "AWAITING_ANSWER";
  const asked = shown.filter(isAsked);
  const waiting = shown.filter(isWaiting);
  const attention = shown.filter((item) => !isWaiting(item) && !isAsked(item));
  const clubs = [...new Map(items.map((item) => [item.organizationId, item.organizationName ?? "Club"]))].map(
    ([id, name]) => ({ id, name }),
  );
  return (
    <>
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Clubs review their own hours. Step in for disputes, flagged or overdue entries and clocks left running, or when a
        club asks you to. Every decision needs a reason and is recorded.
      </p>
      {!canDecide ? (
        <p className="max-w-2xl rounded-xl border border-line bg-white px-4 py-3 text-sm">
          The review workflow is not switched on yet, so this list is read-only.
        </p>
      ) : null}
      {queries && (byClub + byCoach > 0 || answered) ? (
        <nav aria-label="Answers" className="flex flex-wrap gap-2">
          <Tab href={HREF} label={`All (${items.length})`} active={!answered} />
          <Tab href={`${HREF}?answered=CLUB`} label={`Answered by club (${byClub})`} active={answered === "CLUB"} />
          <Tab href={`${HREF}?answered=COACH`} label={`Answered by coach (${byCoach})`} active={answered === "COACH"} />
        </nav>
      ) : null}
      {answered && shown.length === 0 && items.length > 0 ? (
        <EmptyState title="No answers here" body="Answered entries appear here until someone decides them." />
      ) : null}
      {items.length === 0 && !loadFailed ? (
        <EmptyState
          title="Nothing waiting"
          body={
            canDecide
              ? "Hours appear here as soon as a coach submits them."
              : "No disputes, overdue entries, flagged entries or open clocks."
          }
        />
      ) : null}
      {attention.length > 0 ? (
        <section aria-labelledby="needs-attention" className="grid gap-3">
          <h2 id="needs-attention" className="text-base font-semibold text-ink">
            Needs attention ({attention.length})
          </h2>
          <OpsTimeQueue items={attention} canDecide={canDecide} aiDrafts={aiDrafts} queries={queries} />
        </section>
      ) : null}
      {asked.length > 0 ? (
        <section aria-labelledby="waiting-for-answer" className="grid gap-3">
          <h2 id="waiting-for-answer" className="text-base font-semibold text-ink">
            Waiting for an answer ({asked.length})
          </h2>
          <OpsTimeQueue items={asked} canDecide={canDecide} aiDrafts={aiDrafts} queries={queries} />
        </section>
      ) : null}
      {waiting.length > 0 ? (
        <section aria-labelledby="waiting-for-club" className="grid gap-3">
          <h2 id="waiting-for-club" className="text-base font-semibold text-ink">
            Waiting for the club ({waiting.length})
          </h2>
          <OpsTimeQueue items={waiting} canDecide={canDecide} aiDrafts={aiDrafts} queries={queries} />
        </section>
      ) : null}
      {aiDrafts ? <ClubDigestDraft clubs={clubs} /> : null}
    </>
  );
}

async function ApprovedHours({ page }: { page: number }) {
  const response = await springFetch(`/api/v1/ops/time/approved?page=${page}&size=${PAGE_SIZE}`);
  if (!response.ok) return <LoadError what="the approved hours" status={response.status} />;
  const result = await readJson<PageResponse<TimeException>>(response);
  const lastPage = Math.max(0, Math.ceil(result.totalElements / PAGE_SIZE) - 1);
  return (
    <>
      <p className="max-w-2xl text-sm leading-6 text-ink-muted">
        Approved hours that are not on a club invoice yet. Reopen one if it was approved by mistake.
      </p>
      {result.content.length === 0 ? (
        <EmptyState title="No approved hours" body="Approved hours stay here until they are invoiced." />
      ) : (
        <OpsTimeQueue items={result.content} canDecide aiDrafts={false} />
      )}
      {lastPage > 0 ? (
        <nav aria-label="Pages" className="flex flex-wrap items-center gap-3 text-sm">
          {page > 0 ? <Tab href={`${HREF}?view=approved&page=${page - 1}`} label="Previous" active={false} /> : null}
          <span className="text-ink-muted">
            Page {page + 1} of {lastPage + 1}
          </span>
          {page < lastPage ? <Tab href={`${HREF}?view=approved&page=${page + 1}`} label="Next" active={false} /> : null}
        </nav>
      ) : null}
    </>
  );
}
