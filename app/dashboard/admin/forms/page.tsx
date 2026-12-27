import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { FilterLinks } from "@/components/saas/filter-links";
import { FormEditor } from "@/components/saas/form-editor";
import { LoadError } from "@/components/saas/load-error";
import { Pager } from "@/components/saas/pager";
import { StatusBadge } from "@/components/saas/status-badge";
import { failedStatus, readJson, requirePage, springFetch } from "@/lib/api/server";
import type { FormDefinition } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";
import { formBadge, isBuiltInForm, isInternalForm } from "@/lib/saas/form-definition";
import { slicePage, withQuery } from "@/lib/saas/paging";
import { outlineButton, primaryButton, textLink } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/admin/forms");

const LIST = "/dashboard/admin/forms";
const COLUMNS = [{ label: "Form" }, { label: "Version", right: true }, { label: "Status" }, { label: "Changed" }];

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const nameOf = (form: FormDefinition) => form.schemaJson.title || form.slug;

export default async function AdminFormsPage({
  searchParams,
}: {
  searchParams: Promise<{ form?: string; show?: string; page?: string }>;
}) {
  await requirePage("/dashboard/admin/forms");
  const query = await searchParams;
  const response = await springFetch("/api/v1/admin/form-definitions");
  const failed = failedStatus(response);
  if (failed) {
    return (
      <DashboardPage title="Forms">
        <LoadError what="the forms" status={failed} />
      </DashboardPage>
    );
  }
  const forms = await readJson<FormDefinition[]>(response);
  if (query.form) return <OneForm forms={forms} wanted={query.form} />;

  const all = query.show === "all";
  const shown = slicePage(all ? forms : forms.filter((form) => form.status !== "RETIRED"), query.page, 25);
  return (
    <DashboardPage
      title="Forms"
      description="Which answers each form on the public site accepts, and lists the dashboard uses. Nothing changes until you publish."
      actions={
        <Link href={`${LIST}?form=new`} className={primaryButton}>
          New form
        </Link>
      }
    >
      <FilterLinks
        label="Which versions"
        links={[
          { href: LIST, label: "Drafts and published", active: !all },
          { href: `${LIST}?show=all`, label: "All versions", count: forms.length, active: all },
        ]}
      />
      {shown.total === 0 ? (
        <EmptyState title="No forms yet" body="Start the first one with New form." />
      ) : (
        <DataTable label="Forms" columns={COLUMNS}>
          {shown.items.map((form) => (
            <tr key={form.id} className="border-t border-line">
              <td className="min-w-52 px-4 py-2">
                <Link href={`${LIST}?form=${form.id}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
                  {nameOf(form)}
                </Link>
                <p className="text-ink-muted">
                  {form.slug}
                  {isInternalForm(form.slug) ? " · used by the dashboard" : ""}
                </p>
              </td>
              <td className="px-4 py-2 text-right tabular-nums">{form.version}</td>
              <td className="px-4 py-2">
                <StatusBadge {...formBadge(form.status)} />
              </td>
              <td className="whitespace-nowrap px-4 py-2">{form.updatedAt ? day.format(new Date(form.updatedAt)) : "—"}</td>
            </tr>
          ))}
        </DataTable>
      )}
      <Pager slice={shown} label="Pages of forms" href={(page) => withQuery(LIST, { show: all ? "all" : undefined, page })} />
    </DashboardPage>
  );
}

function OneForm({ forms, wanted }: { forms: FormDefinition[]; wanted: string }) {
  const form = forms.find((item) => item.id === wanted) ?? null;
  const back = (
    <Link href={LIST} className={outlineButton}>
      All forms
    </Link>
  );
  if (!form && wanted !== "new") {
    return (
      <DashboardPage title="Forms" actions={back}>
        <LoadError what="this form" status={404} />
      </DashboardPage>
    );
  }
  const versions = form ? forms.filter((item) => item.slug === form.slug) : [];
  const live = versions.find((item) => item.status === "PUBLISHED");
  const newer = versions.find((item) => item.status === "DRAFT" && item.id !== form?.id);
  return (
    <DashboardPage title={form ? nameOf(form) : "New form"} actions={back} wide>
      {form ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-ink-muted">
          <StatusBadge {...formBadge(form.status)} />
          <span>Version {form.version}</span>
          {form.status !== "DRAFT" ? (
            <span>
              This version cannot be changed. Your changes are saved as a new draft, and nothing goes live until you publish it.
            </span>
          ) : null}
          {newer ? (
            <Link href={`${LIST}?form=${newer.id}`} className={`inline-flex min-h-11 items-center ${textLink}`}>
              Open the draft, version {newer.version}
            </Link>
          ) : null}
        </div>
      ) : null}
      {form && isBuiltInForm(form.slug) ? (
        <p className="max-w-3xl rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-ink">
          The public page for this form asks fixed questions, and publishing here does not change them. It changes which answers are
          accepted: answers to a question you remove are no longer saved, and if you require a question the page does not ask, nobody
          can send the form. A developer has to change the page itself.
        </p>
      ) : null}
      <FormEditor key={form ? `${form.id}-${form.status}` : "new"} form={form} liveVersion={live?.version ?? null} />
    </DashboardPage>
  );
}
