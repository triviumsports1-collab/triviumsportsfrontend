import Link from "next/link";
import { AttentionList, type AttentionItem } from "@/components/saas/attention-list";
import { ClubSwitcher } from "@/components/saas/club-switcher";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { NoClub } from "@/components/saas/no-club";
import { SectionHeading } from "@/components/saas/section-heading";
import { ShiftList } from "@/components/saas/shift-list";
import { StatCard } from "@/components/saas/stat-card";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage, type Loaded } from "@/lib/api/server";
import type { Invoice, Me, Organization, PageResponse, Placement, Shift, Timesheet } from "@/lib/api/types";
import { can, canInClub, pageMetadata } from "@/lib/auth/access";
import { clubDecides } from "@/lib/saas/club-hours";
import { chooseClub } from "@/lib/saas/club-page";
import { splitShifts } from "@/lib/saas/coach-hours";
import { formatMinor } from "@/lib/saas/money";
import { withQuery } from "@/lib/saas/paging";
import { clubInvoiceState, dayText, invoiceName } from "@/lib/saas/payment-text";
import { INVOICE_TONE } from "@/lib/saas/status";
import { formatDate, formatDuration } from "@/lib/saas/time-format";
import { textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/club");

const HOURS = "/dashboard/club/timesheets";
const INVOICES = "/dashboard/club/invoices";
const SHIFTS = "/dashboard/club/shifts";
const SHOWN = 3;
/** The most the API returns at once; the total is always complete. */
const MOST = 100;

type Work = {
  club: Organization;
  /** Entries this club can approve now: the first hundred, and how many there are. */
  waiting: Timesheet[];
  waitingTotal: number;
  needsReply: number;
  invoices: Invoice[];
  /** What this person may see here. */
  hours: boolean;
  billing: boolean;
  failed: number | null;
};

export default async function ClubHomePage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const me = await requirePage("/dashboard/club");
  const { clubs, club, failed } = await chooseClub(me, "/dashboard/club", (await searchParams).org);
  if (!club) return <NoClub title="Home" failed={failed} />;
  // What needs doing is listed for every club; the rest of the page is about the chosen one.
  const [work, shifts, placements] = await Promise.all([
    Promise.all(clubs.map((item) => loadWork(me, item))),
    loadJson<Shift[]>(`/api/v1/organizations/${club.id}/shifts`),
    loadJson<Placement[]>(`/api/v1/organizations/${club.id}/placements`),
  ]);
  const here = work.find((item) => item.club.id === club.id) ?? work[0];
  const partFailed =
    work.find((item) => item.failed)?.failed ?? (shifts.ok ? null : shifts.status) ?? (placements.ok ? null : placements.status);
  const upcoming = splitShifts(shifts.ok ? shifts.data : [], new Date()).upcoming.filter((shift) => shift.status === "SCHEDULED");
  const coaches = new Set(
    (placements.ok ? placements.data : []).filter((item) => item.status === "ACTIVE").map((item) => item.coachUserId),
  ).size;
  const owed = here.invoices.filter((invoice) => clubInvoiceState(invoice).payable);
  const oneCurrency = new Set(owed.map((invoice) => invoice.currency)).size === 1;
  const at = (path: string, query: Record<string, string> = {}) => withQuery(path, { org: club.id, ...query });

  return (
    <DashboardPage title={club.name} description="What needs you today, and what is coming up.">
      <ClubSwitcher clubs={clubs} current={club.id} path="/dashboard/club" />
      {partFailed ? <LoadError what="part of this page" status={partFailed} /> : null}
      <AttentionList items={work.flatMap((item) => attentionItems(item, clubs.length > 1))} unsure={partFailed !== null} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {here.hours ? (
          <StatCard label="Entries to approve" value={here.waitingTotal} href={at(HOURS, { status: "SUBMITTED" })} />
        ) : null}
        {here.billing ? (
          <StatCard
            label={owed.length === 1 ? "To pay, 1 invoice" : `To pay, ${owed.length} invoices`}
            value={
              owed.length === 0 || oneCurrency
                ? formatMinor(owed.reduce((sum, invoice) => sum + invoice.balanceCents, 0), owed[0]?.currency ?? "USD")
                : owed.length
            }
            href={at(INVOICES, { view: "open" })}
          />
        ) : null}
        {shifts.ok ? <StatCard label="Upcoming shifts" value={upcoming.length} href={at(SHIFTS)} /> : null}
        {placements.ok ? (
          <StatCard
            label="Coaches placed now"
            value={coaches}
            href={me.features?.placementWorkflow === true ? at("/dashboard/club/coaches") : undefined}
          />
        ) : null}
      </div>
      {shifts.ok ? (
        <section aria-labelledby="next-shifts" className="grid gap-3">
          <SectionHeading id="next-shifts" text="Next shifts" href={at(SHIFTS)} link="All shifts" />
          {upcoming.length === 0 ? (
            <EmptyState title="No upcoming shifts" body="Shifts your club schedules will show here." />
          ) : (
            <ShiftList shifts={upcoming.slice(0, SHOWN)} />
          )}
        </section>
      ) : null}
      {here.invoices.length > 0 ? (
        <section aria-labelledby="latest-invoices" className="grid gap-3">
          <SectionHeading id="latest-invoices" text="Latest invoices" href={at(INVOICES)} link="All invoices" />
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {here.invoices.slice(0, SHOWN).map((invoice) => {
              const state = clubInvoiceState(invoice);
              return (
                <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <Link href={at(`${INVOICES}/${invoice.id}`)} className={`inline-flex min-h-11 items-center ${textLink}`}>
                    {invoiceName(invoice)}
                  </Link>
                  <span className="flex flex-wrap items-center gap-3">
                    <span className="tabular-nums">{formatMinor(invoice.totalCents, invoice.currency)}</span>
                    <StatusBadge label={state.label} tone={INVOICE_TONE[state.tone]} />
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </DashboardPage>
  );
}

/** Billing accounts and club staff may not read everything: only what this person may see in this club is asked for. */
async function loadWork(me: Me, club: Organization): Promise<Work> {
  const hours = can(me, "hours.review") && canInClub(me, club.id, "manage");
  const billing = canInClub(me, club.id, "billing");
  const search = `/api/v1/organizations/${club.id}/timesheets/search`;
  const [submitted, asked, invoices] = await Promise.all([
    hours ? loadJson<PageResponse<Timesheet>>(`${search}?status=SUBMITTED&size=${MOST}`) : null,
    hours && can(me, "hours.reply") && me.features?.timeQueries === true
      ? loadJson<PageResponse<Timesheet>>(`${search}?needsReply=true&size=1`)
      : null,
    billing ? loadJson<Invoice[]>(`/api/v1/organizations/${club.id}/invoices`) : null,
  ]);
  const parts: (Loaded<unknown> | null)[] = [submitted, asked, invoices];
  const broken = parts.find((part) => part?.ok === false);
  const rows = submitted?.ok ? submitted.data.content : [];
  const waiting = rows.filter(clubDecides);
  return {
    club,
    waiting,
    // Entries that Trivium has to look at first are not the club's to approve.
    waitingTotal: submitted?.ok ? submitted.data.totalElements - (rows.length - waiting.length) : 0,
    needsReply: asked?.ok ? asked.data.totalElements : 0,
    invoices: invoices?.ok ? invoices.data : [],
    hours: submitted?.ok === true,
    billing: invoices?.ok === true,
    failed: broken && !broken.ok ? broken.status : null,
  };
}

/** Most urgent first: late invoices, Trivium's questions, hours to approve, then invoices to pay. */
function attentionItems(work: Work, several: boolean): AttentionItem[] {
  const { club, waiting, waitingTotal, needsReply, invoices } = work;
  const items: AttentionItem[] = [];
  const detail = (...parts: (string | null)[]) => [several ? club.name : null, ...parts].filter(Boolean).join(" · ") || undefined;
  const invoiceItem = (invoice: Invoice): AttentionItem => {
    const state = clubInvoiceState(invoice);
    return {
      key: invoice.id,
      title: `${invoiceName(invoice)}: ${formatMinor(invoice.balanceCents, invoice.currency)}`,
      detail: detail(invoice.dueOn ? `Due ${dayText(invoice.dueOn)}` : null, state.note),
      badge: { label: state.label, tone: INVOICE_TONE[state.tone] },
      href: withQuery(`${INVOICES}/${invoice.id}`, { org: club.id }),
      action: "Open invoice",
    };
  };
  const payable = invoices.filter((invoice) => clubInvoiceState(invoice).payable);
  items.push(...payable.filter((invoice) => clubInvoiceState(invoice).tone === "late").map(invoiceItem));
  if (needsReply > 0) {
    items.push({
      key: `${club.id}-reply`,
      title: `${needsReply} ${needsReply === 1 ? "entry needs" : "entries need"} your reply`,
      detail: detail("Trivium has a question about these hours."),
      href: withQuery(HOURS, { org: club.id, status: "NEEDS_REPLY" }),
      action: "Answer now",
    });
  }
  if (waitingTotal > 0) {
    const minutes = waiting.reduce((sum, row) => sum + row.minutesWorked, 0);
    const oldest = waiting.map((row) => row.periodStart).sort()[0];
    items.push({
      key: `${club.id}-approve`,
      title: `${waitingTotal} ${waitingTotal === 1 ? "entry" : "entries"} to approve`,
      // With more than one page of them, the sum and the oldest day would not cover all.
      detail: waitingTotal === waiting.length && oldest ? detail(formatDuration(minutes), `Oldest from ${formatDate(oldest)}`) : detail(),
      href: withQuery(HOURS, { org: club.id, status: "SUBMITTED" }),
      action: "Review hours",
    });
  }
  items.push(...payable.filter((invoice) => clubInvoiceState(invoice).tone !== "late").map(invoiceItem));
  return items;
}
