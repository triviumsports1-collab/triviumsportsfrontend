import Link from "next/link";
import { ConvertLeadButton } from "@/components/saas/convert-lead-button";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { InviteButton } from "@/components/saas/invite-button";
import { LeadStatusForm } from "@/components/saas/lead-status-form";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { StatusBadge } from "@/components/saas/status-badge";
import { loadJson, requirePage } from "@/lib/api/server";
import type { JobPosting, OpsLead, Organization, PageResponse } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { apiPage, serverSlice, withQuery } from "@/lib/saas/paging";
import { leadBadge } from "@/lib/saas/status";
import { formatDate } from "@/lib/saas/time-format";
import { outlineButton, textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/ops/leads");

export const dynamic = "force-dynamic";
export const revalidate = 0;

const PATH = "/dashboard/ops/leads";
const PAGE_SIZE = 25;
/** The most jobs the API returns at once. */
const MOST_JOBS = 50;

const AUDIENCES = [
  { id: "", label: "All", one: "" },
  { id: "COACH", label: "Coaches", one: "Coach" },
  { id: "CLUB", label: "Clubs", one: "Club" },
  { id: "PLAYER", label: "Players", one: "Player" },
  { id: "CONTACT", label: "Contact messages", one: "Contact message" },
] as const;

const audienceName = (id: string) => AUDIENCES.find((item) => item.id === id)?.one ?? id;

/** "weeklyHours" becomes "Weekly hours". */
function questionLabel(key: string): string {
  const words = key.replace(/([A-Z])/g, " $1").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function answerText(value: unknown): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return Array.isArray(value) ? value.join(", ") : String(value);
}

const received = (lead: OpsLead) => (lead.createdAt ? formatDate(lead.createdAt.slice(0, 10)) : "Not known");

/** Every page of the jobs, so that an older published job can still be chosen. */
async function loadJobs(): Promise<JobPosting[]> {
  const get = (page: number) => loadJson<PageResponse<JobPosting>>(`/api/v1/ops/jobs?page=${page}&size=${MOST_JOBS}`);
  const first = await get(0);
  if (!first.ok) return [];
  const pages = Math.ceil(first.data.totalElements / first.data.size);
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => get(index + 1)));
  return [first, ...rest].flatMap((page) => (page.ok ? page.data.content : [])).filter((job) => job.status === "PUBLISHED");
}

/** Coaches and clubs can be invited straight from their enquiry. */
function LeadInvite({ lead, clubs }: { lead: OpsLead; clubs: { id: string; name: string }[] }) {
  const text = (key: string) => {
    const value = lead.payload?.[key];
    return typeof value === "string" ? value.trim() : "";
  };
  if (lead.audience === "COACH") {
    return (
      <InviteButton label="Invite coach" kind="coach" email={lead.email ?? ""} name={lead.displayName ?? ""} leadId={lead.id} />
    );
  }
  if (lead.audience !== "CLUB") {
    return null;
  }
  // The list shows "club · contact" as the name, which is all there is if the form had other questions.
  const [shownClub = "", shownContact = ""] = (lead.displayName ?? "").split(" · ");
  const [city = "", state = ""] = text("location").split(",").map((part) => part.trim());
  return (
    <InviteButton
      label="Invite club"
      kind="club"
      email={lead.email ?? ""}
      name={text("contactName") || shownContact}
      leadId={lead.id}
      clubs={clubs}
      newClub={{ name: text("clubName") || shownClub, city, state }}
    />
  );
}

export default async function OpsLeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ audience?: string; leadId?: string; page?: string }>;
}) {
  const me = await requirePage("/dashboard/ops/leads");
  const invitations = me.features?.invitations === true;
  const params = await searchParams;
  const audience = AUDIENCES.find((item) => item.id !== "" && item.id === params.audience?.trim().toUpperCase())?.id;
  const [leads, selected, jobs, organizations] = await Promise.all([
    loadJson<PageResponse<OpsLead>>(withQuery("/api/v1/ops/leads", { audience, page: apiPage(params.page), size: PAGE_SIZE })),
    params.leadId ? loadJson<OpsLead>(`/api/v1/ops/leads/${encodeURIComponent(params.leadId)}`) : null,
    loadJobs(),
    invitations ? loadJson<Organization[]>("/api/v1/organizations") : null,
  ]);
  const clubs = organizations?.ok ? organizations.data.map(({ id, name }) => ({ id, name })) : [];
  const slice = leads.ok ? serverSlice(leads.data) : null;
  const page = slice && slice.page > 1 ? slice.page : undefined;
  // Without its answers a lead has no name or email, so it cannot be hired or invited.
  const actions = (lead: OpsLead) => lead.readable === false ? null : (
    <div className="flex flex-wrap gap-2">
      <ConvertLeadButton leadId={lead.id} leadName={lead.displayName || "this lead"} jobs={jobs} />
      {invitations ? <LeadInvite lead={lead} clubs={clubs} /> : null}
    </div>
  );
  return (
    <DashboardPage
      title={audience === "PLAYER" || audience === "CONTACT" ? AUDIENCES.find((item) => item.id === audience)!.label : "Leads"}
      description="People who filled in a form on the public site, the newest first. They have no account until you invite them."
      actions={
        // A download, not a page: it must not be opened by the router.
        <a href={withQuery(`${PATH}/export`, { audience })} className={outlineButton}>
          Export to Excel
        </a>
      }
      wide
    >
      <FilterLinks
        label="Which leads"
        links={AUDIENCES.map((item) => ({
          href: withQuery(PATH, { audience: item.id }),
          label: item.label,
          active: (audience ?? "") === item.id,
        }))}
      />
      {selected && !selected.ok ? <LoadError what="this lead" status={selected.status} /> : null}
      {selected?.ok ? (
        <section aria-labelledby="open-lead" className="rounded-2xl border border-brand bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="open-lead" className="text-lg font-semibold">
                {selected.data.displayName || "Lead"}
              </h2>
              <p className="text-sm text-ink-muted">
                {audienceName(selected.data.audience)} · received {received(selected.data)}
              </p>
            </div>
            <Link href={withQuery(PATH, { audience, page })} scroll={false} className={outlineButton}>
              Close
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="w-full max-w-xs">
              <LeadStatusForm key={selected.data.id} leadId={selected.data.id} current={selected.data.status} />
            </div>
            {actions(selected.data)}
          </div>
          {selected.data.readable === false ? (
            <p className="mt-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-ink">
              The answers of this lead are stored but cannot be read. Nothing was deleted. Ask a developer to check the encryption key,
              and quote the lead ID {selected.data.id}.
            </p>
          ) : null}
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            {Object.entries(selected.data.payload ?? {}).map(([key, value]) => (
              <div key={key} className="min-w-0">
                <dt className="text-sm text-ink-muted">{questionLabel(key)}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm">{answerText(value)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      {!leads.ok ? <LoadError what="the leads" status={leads.status} /> : null}
      {slice && slice.items.length === 0 ? (
        <EmptyState title="No leads yet" body="When someone sends a form on the public site, it appears here." />
      ) : null}
      {slice && slice.items.length > 0 ? (
        <>
          <DataTable
            label="Leads"
            columns={[
              { label: "Name" },
              ...(audience ? [] : [{ label: "Form" }]),
              { label: "Contact" },
              { label: "Status" },
              { label: "Received" },
              { label: "Actions", hidden: true },
            ]}
          >
            {slice.items.map((row) => (
              <tr key={row.id} className={`border-b border-line last:border-0 ${params.leadId === row.id ? "bg-brand/10" : "hover:bg-canvas"}`}>
                <td className="px-4 py-2">
                  <Link href={withQuery(PATH, { audience, page, leadId: row.id })} className={`inline-flex min-h-11 items-center ${textLink}`}>
                    {row.displayName || "Lead without a name"}
                  </Link>
                </td>
                {audience ? null : <td className="px-4 py-2 text-ink-muted">{audienceName(row.audience)}</td>}
                <td className="px-4 py-2">
                  {row.readable === false ? "Cannot be read" : (row.email ?? "No email")}
                  {row.phone ? <span className="block text-ink-muted">{row.phone}</span> : null}
                </td>
                <td className="px-4 py-2">
                  <StatusBadge {...leadBadge(row.status)} />
                </td>
                <td className="whitespace-nowrap px-4 py-2 text-ink-muted">{received(row)}</td>
                <td className="px-4 py-2">{actions(row)}</td>
              </tr>
            ))}
          </DataTable>
          <Pager slice={slice} label="Pages of leads" href={(next) => withQuery(PATH, { audience, page: next > 1 ? next : undefined })} />
        </>
      ) : null}
    </DashboardPage>
  );
}
