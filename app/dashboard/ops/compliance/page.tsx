import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage } from "@/lib/api/server";
import type { OpsVisaRow } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { expiresSoon, expiryBadge, expiryDates, PATHWAY_LABEL, type ExpiryDate } from "@/lib/saas/coach-hours";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { formatDate } from "@/lib/saas/time-format";

export const metadata = pageMetadata("/dashboard/ops/compliance");

export const dynamic = "force-dynamic";

const PATH = "/dashboard/ops/compliance";
const PAGE_SIZE = 25;
const DISCLAIMER =
  "Trivium Sports is not a law firm and does not provide legal advice. Consult licensed immigration counsel.";

export default async function OpsCompliancePage({ searchParams }: { searchParams: Promise<{ show?: string; page?: string }> }) {
  await requirePage("/dashboard/ops/compliance");
  const params = await searchParams;
  const loaded = await loadJson<OpsVisaRow[]>("/api/v1/ops/visa-snapshots");
  const today = new Date().toISOString().slice(0, 10);
  // The date that runs out first decides the place in the list.
  const rows = (loaded.ok ? loaded.data : [])
    .map((row) => {
      const dates = expiryDates(row, today);
      return { ...row, dates, soonest: Math.min(...dates.map((date) => date.days ?? Infinity)) };
    })
    .sort((a, b) => (a.soonest === b.soonest ? a.email.localeCompare(b.email) : a.soonest - b.soonest));
  const due = rows.filter((row) => row.alert);
  const onlyDue = params.show === "due";
  const slice = slicePage(onlyDue ? due : rows, params.page, PAGE_SIZE);
  const href = (show: string | undefined, page = 1) => withQuery(PATH, { show, page: page > 1 ? page : undefined });
  return (
    <DashboardPage
      title="Work authorization"
      description="The dates coaches entered themselves, the soonest first. Coaches are reminded at 90, 60, 30 and 7 days."
      wide
    >
      {!loaded.ok ? (
        <LoadError what="the dates" status={loaded.status} />
      ) : (
        <>
          <FilterLinks
            label="Which coaches"
            links={[
              { href: href(undefined), label: "All", count: rows.length, active: !onlyDue },
              { href: href("due"), label: "Expired or within 90 days", count: due.length, active: onlyDue },
            ]}
          />
          {slice.items.length === 0 ? (
            <EmptyState
              title={onlyDue ? "Nothing runs out within 90 days" : "No dates yet"}
              body={onlyDue ? "Dates appear here 90 days before they run out." : "Coaches add their dates from their own dashboard."}
            />
          ) : (
            <DataTable
              label="Work authorization"
              columns={[
                { label: "Coach" },
                { label: "May work now" },
                { label: "Status" },
                { label: "Status ends" },
                { label: "Work permit (EAD) ends" },
                { label: "Passport ends" },
              ]}
            >
              {slice.items.map((row) => (
                <tr key={row.userId} className="border-b border-line align-top last:border-0">
                  <td className="px-4 py-3 font-medium">{row.email || "Coach without an email"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge {...(row.workAuthorizedNow ? { label: "Yes", tone: "good" } : { label: "No", tone: "problem" })} />
                  </td>
                  <td className="min-w-44 px-4 py-3">{row.currentStatus ? PATHWAY_LABEL[row.currentStatus] : "Not set"}
                    {row.targetPathway ? <span className="block text-ink-muted">Aiming for {PATHWAY_LABEL[row.targetPathway]}</span> : null}
                  </td>
                  {row.dates.map((date) => (
                    <DateCell key={date.key} date={date} />
                  ))}
                </tr>
              ))}
            </DataTable>
          )}
          <Pager slice={slice} label="Pages of coaches" href={(page) => href(onlyDue ? "due" : undefined, page)} />
        </>
      )}
      <p className="text-sm text-ink-muted">{rows[0]?.disclaimer ?? DISCLAIMER}</p>
    </DashboardPage>
  );
}

function DateCell({ date }: { date: ExpiryDate }) {
  return (
    <td className="whitespace-nowrap px-4 py-3">
      {date.date ? formatDate(date.date) : <span className="text-ink-muted">Not added</span>}
      {expiresSoon(date) ? (
        <span className="mt-1 block">
          <StatusBadge {...expiryBadge(date.days)} />
        </span>
      ) : null}
    </td>
  );
}
