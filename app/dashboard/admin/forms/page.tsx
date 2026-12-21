import { DashboardPage } from "@/components/saas/dashboard-page";
import { FormBuilder } from "@/components/saas/form-builder";
import { LoadError } from "@/components/saas/load-error";
import { readJson, requireRoles, springFetch, failedStatus } from "@/lib/api/server";
import { FORM_ADMIN_ROLES } from "@/lib/auth/roles";
import type { FormDefinition } from "@/lib/api/types";

export default async function AdminFormsPage() {
  await requireRoles(FORM_ADMIN_ROLES);
  const response = await springFetch("/api/v1/admin/form-definitions");
  let loadFailed: number | null = null;
  const forms = response.ok ? await readJson<FormDefinition[]>(response) : [];
  loadFailed ??= failedStatus(response);
  return (
    <DashboardPage title="Form builder">
      {loadFailed ? <LoadError what="part of this page" status={loadFailed} /> : null}
      <p className="text-sm text-ink-muted">
        Publish JSON Schema. Extra club or coach fields stay in schema documents — no new database columns.
      </p>
      <FormBuilder forms={forms} />
    </DashboardPage>
  );
}
