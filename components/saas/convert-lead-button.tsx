"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { JobPosting } from "@/lib/api/types";
import { convertLeadToApplicationAction } from "@/lib/saas/actions";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

export function ConvertLeadButton({
  leadId,
  leadName,
  jobs,
}: {
  leadId: string;
  leadName: string;
  jobs: JobPosting[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [jobId, setJobId] = useState(jobs[0]?.id ?? "");
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);

  async function onConvert(event: React.FormEvent) {
    event.preventDefault();
    if (!jobId) {
      setDetail("Choose a published job.");
      return;
    }
    if (!/^[0-9a-fA-F-]{36}$/.test(jobId)) {
      setDetail("Choose a published job.");
      return;
    }
    setPending(true);
    setDetail(null);
    const result = await convertLeadToApplicationAction(leadId, jobId);
    setPending(false);
    if (!result.ok || !result.id) {
      setDetail(result.problem?.detail ?? result.problem?.title ?? "Could not move this lead into hiring.");
      return;
    }
    setOpen(false);
    router.push(`/dashboard/ops/hiring?applicationId=${result.id}`);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Move to hiring: ${leadName}`}
        className={outlineButton}
        onClick={() => {
          setDetail(null);
          setJobId((current) => current || jobs[0]?.id || "");
          setOpen(true);
        }}
      >
        Move to hiring
      </button>
      {open ? (
        <Modal eyebrow={leadName} title="Move to hiring" onClose={() => setOpen(false)}>
            <p className="mt-2 text-sm leading-6 text-ink-muted">
              They appear on the hiring board under Applied, with the name, contact details, experience and notes from
              their form.
            </p>
            <form onSubmit={(event) => void onConvert(event)} className="mt-4 space-y-3">
              <ProblemAlert detail={detail} />
              {jobs.length === 0 ? (
                <p className="rounded-xl border border-line bg-canvas px-3 py-3 text-sm text-ink-muted">
                  Publish a job first. Then you can move this person into hiring for it.
                </p>
              ) : (
                <label className="block text-sm font-medium text-ink">
                  Job
                  <select
                    required
                    value={jobId}
                    onChange={(event) => setJobId(event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm"
                  >
                    <option value="">Choose a job</option>
                    {jobs.map((job) => (
                      <option key={job.id} value={job.id}>
                        {job.title}
                        {job.city ? ` · ${job.city}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  className={outlineButton}
                  onClick={() => setOpen(false)}
                >
                  Go back
                </button>
                <button
                  type="submit"
                  disabled={pending || jobs.length === 0}
                  className={primaryButton}
                >
                  {pending ? "Moving…" : "Add to Applied"}
                </button>
              </div>
            </form>
        </Modal>
      ) : null}
    </>
  );
}
