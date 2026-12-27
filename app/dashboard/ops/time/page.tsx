import { ClubDigestDraft } from "@/components/saas/club-digest-draft";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { LoadError } from "@/components/saas/load-error";
import { OpsTimeQueue } from "@/components/saas/ops-time-queue";
import { Pager } from "@/components/saas/pager";
import { loadJson, requirePage } from "@/lib/api/server";
import type { PageResponse, TimeException } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { answeredSide, splitQueue } from "@/lib/saas/ops-hours";
import { apiPage, serverSlice, slicePage, withQuery } from "@/lib/saas/paging";

export const metadata = pageMetadata("/dashboard/ops/time");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/ops/time";
const PAGE_SIZE = 20;

type View = "attention" | "asked" | "club" | "approved";

const EMPTY: Record<View, { title: string; body: string }> = {
  attention: { title: "Nothing needs Trivium", body: "Disputes, flagged or overdue entries and clocks left running appear here." },
  asked: { title: "No open questions", body: "Entries sent back with a question stay here until they are answered." },
  club: { title: "Nothing waits for a club", body: "Hours appear here as soon as a coach submits them." },
  approved: { title: "No approved hours", body: "Approved hours stay here until they are invoiced." },
};

const ABOUT: Record<View, string> = {
  attention: "Every decision needs a reason and is recorded.",
  asked: "Take one back if you no longer need the answer.",
  club: "The club decides these. Step in only when it asks you to.",
  approved: "Approved, and not on a club invoice yet. Reopen one if it was approved by mistake.",
};

export default async function OpsTimePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; page?: string; answered?: string }>;
}) {
  const me = await requirePage("/dashboard/ops/time");
  const canDecide = me.features?.timeReviewWorkflow === true;
  const aiDrafts = me.features?.aiDrafts === true;
  const queries = me.features?.timeQueries === true;
  const params = await searchParams;
  const view: View =
    params.view === "asked" || params.view === "club" || (params.view === "approved" && canDecide) ? params.view : "attention";
  const answered = params.answered === "CLUB" || params.answered === "COACH" ? params.answered : undefined;
  const [loaded, approved] = await Promise.all([
    loadJson<TimeException[]>("/api/v1/ops/time/exceptions"),
    view === "approved"
      ? loadJson<PageResponse<TimeException>>(`/api/v1/ops/time/approved?page=${apiPage(params.page)}&size=${PAGE_SIZE}`)
      : null,
  ]);
  const all = loaded.ok ? loaded.data : [];
  const queue = splitQueue(all);
  const byClub = queue.attention.filter((item) => answeredSide(item) === "CLUB").length;
  const byCoach = queue.attention.filter((item) => answeredSide(item) === "COACH").length;
  const rows =
    view === "asked"
      ? queue.asked
      : view === "club"
        ? queue.waiting
        : queue.attention.filter((item) => !answered || answeredSide(item) === answered);
  const slice = approved ? (approved.ok ? serverSlice(approved.data) : null) : loaded.ok ? slicePage(rows, params.page, PAGE_SIZE) : null;
  const failed = approved ? (approved.ok ? null : approved.status) : loaded.ok ? null : loaded.status;
  const to = (next: View) => withQuery(PATH, { view: next === "attention" ? undefined : next });
  const clubs = [...new Map(all.map((item) => [item.organizationId, item.organizationName ?? "Club"]))].map(([id, name]) => ({ id, name }));

  return (
    <DashboardPage
      title="Hours review"
      description="Clubs approve their own hours. Trivium steps in for disputes, flagged or overdue entries, and clocks left running."
      wide
    >
      <FilterLinks
        label="Which hours"
        links={[
          { href: to("attention"), label: "Needs Trivium", count: loaded.ok ? queue.attention.length : undefined, active: view === "attention" },
          ...(queries || queue.asked.length > 0
            ? [{ href: to("asked"), label: "Waiting for an answer", count: loaded.ok ? queue.asked.length : undefined, active: view === "asked" }]
            : []),
          { href: to("club"), label: "Waiting for the club", count: loaded.ok ? queue.waiting.length : undefined, active: view === "club" },
          ...(canDecide ? [{ href: to("approved"), label: "Approved", active: view === "approved" }] : []),
        ]}
      />
      {view === "attention" && queries && (byClub + byCoach > 0 || answered) ? (
        <FilterLinks
          label="Answers"
          prefix="Show"
          links={[
            { href: PATH, label: "All", active: !answered },
            { href: `${PATH}?answered=CLUB`, label: "Answered by club", count: byClub, active: answered === "CLUB" },
            { href: `${PATH}?answered=COACH`, label: "Answered by coach", count: byCoach, active: answered === "COACH" },
          ]}
        />
      ) : null}
      {!canDecide ? (
        <p className="max-w-2xl rounded-2xl border border-line bg-white px-4 py-3 text-sm">
          The review workflow is not switched on yet, so this list is read-only.
        </p>
      ) : null}
      {failed ? <LoadError what={view === "approved" ? "the approved hours" : "the hours to review"} status={failed} /> : null}
      {slice && slice.items.length === 0 ? (
        <EmptyState
          title={answered ? "No answers here" : EMPTY[view].title}
          body={answered ? "Answered entries appear here until someone decides them." : EMPTY[view].body}
        />
      ) : null}
      {slice && slice.items.length > 0 ? (
        <>
          <p className="max-w-2xl text-sm leading-6 text-ink-muted">{ABOUT[view]}</p>
          <OpsTimeQueue items={slice.items} canDecide={canDecide} aiDrafts={aiDrafts && view !== "approved"} queries={queries} />
          <Pager
            slice={slice}
            label="Pages of hours"
            href={(page) => withQuery(PATH, { view: view === "attention" ? undefined : view, answered, page: page > 1 ? page : undefined })}
          />
        </>
      ) : null}
      {aiDrafts && view !== "approved" ? <ClubDigestDraft clubs={clubs} /> : null}
    </DashboardPage>
  );
}
