"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { areaClass, Field, focusFirstError, formProblem, inputClass, NO_PROBLEM } from "@/components/saas/field";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import type { Organization } from "@/lib/api/types";
import { createOpsJobAction } from "@/lib/saas/actions";
import { primaryButton } from "@/lib/ui-classes";

const SHOWN = ["organizationId", "title", "description", "requirements", "city", "state", "roleType"] as const;
const ROLE_TYPES = [
  { value: "COACH_STAFF", label: "Coach or staff" },
  { value: "PLAYER_TRIAL", label: "Player trial" },
  { value: "PLAYER_SEASON", label: "Player season" },
  { value: "OTHER", label: "Other" },
] as const;

export function CreateJobForm({ organizations }: { organizations: Organization[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [published, setPublished] = useState(false);
  const [problem, setProblem] = useState(NO_PROBLEM);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "");
    setPending(true);
    const result = await createOpsJobAction({
      organizationId: text("organizationId"),
      title: text("title"),
      description: text("description"),
      requirements: text("requirements"),
      city: text("city"),
      state: text("state"),
      remoteFlag: data.get("remoteFlag") === "on",
      roleType: ROLE_TYPES.find((type) => type.value === text("roleType"))?.value ?? "COACH_STAFF",
      published,
    });
    setPending(false);
    if (!result.ok) {
      setProblem(formProblem(result, SHOWN, "Could not create the job"));
      focusFirstError(form);
      return;
    }
    toast(published ? "Job created and published." : "Job saved. It is not published yet.");
    router.push("/dashboard/ops/jobs");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 rounded-2xl border border-line bg-white p-4 sm:grid-cols-2 sm:p-6">
      <div className="empty:hidden sm:col-span-2">
        <ProblemAlert detail={problem.detail} />
      </div>
      <Field label="Club" wide error={problem.fields.organizationId}>
        {(control) => (
          <select {...control} name="organizationId" required defaultValue="" className={inputClass}>
            <option value="">Choose a club</option>
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {[org.name, [org.city, org.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Job title" wide error={problem.fields.title}>
        {(control) => <input {...control} name="title" required maxLength={255} className={inputClass} />}
      </Field>
      <Field label="Description" wide error={problem.fields.description}>
        {(control) => <textarea {...control} name="description" required rows={6} className={areaClass} />}
      </Field>
      <Field label="Requirements (optional)" wide error={problem.fields.requirements}>
        {(control) => <textarea {...control} name="requirements" rows={4} className={areaClass} />}
      </Field>
      <Field label="City (optional)" error={problem.fields.city}>
        {(control) => <input {...control} name="city" maxLength={128} className={inputClass} />}
      </Field>
      <Field label="State (optional)" error={problem.fields.state}>
        {(control) => <input {...control} name="state" maxLength={128} className={inputClass} />}
      </Field>
      <Field label="Kind of job" error={problem.fields.roleType}>
        {(control) => (
          <select {...control} name="roleType" defaultValue="COACH_STAFF" className={inputClass}>
            {ROLE_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <label className="flex min-h-11 items-center gap-2 self-end text-sm font-medium">
        <input name="remoteFlag" type="checkbox" className="size-5 accent-brand-deep" />
        Can be done remotely
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium sm:col-span-2">
        <input
          type="checkbox"
          checked={published}
          onChange={(event) => setPublished(event.target.checked)}
          className="size-5 accent-brand-deep"
        />
        Publish now, so that anyone can read it and apply
      </label>
      <button type="submit" disabled={pending} className={`${primaryButton} justify-self-start sm:col-span-2`}>
        {pending ? "Saving…" : published ? "Create and publish" : "Save without publishing"}
      </button>
    </form>
  );
}
