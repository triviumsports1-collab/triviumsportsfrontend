"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/saas/confirm-dialog";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import { updateOpsJobAction } from "@/lib/saas/actions";
import { outlineButton } from "@/lib/ui-classes";

/** Puts a job on the public job board or takes it off, after saying which of the two it is. */
export function JobPublishToggle({ jobId, title, published }: { jobId: string; title: string; published: boolean }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const label = published ? "Unpublish" : "Publish";

  async function run() {
    const result = await updateOpsJobAction(jobId, { published: !published });
    if (!result.ok) return <ProblemAlert detail={result.problem?.detail ?? "Could not change this job"} />;
    setOpen(false);
    toast(published ? "Job taken off the public board." : "Job published.");
    return null;
  }

  return (
    <>
      <button type="button" aria-label={`${label}: ${title}`} className={outlineButton} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open ? (
        <ConfirmDialog
          eyebrow={title}
          title={published ? "Take this job off the public board?" : "Publish this job?"}
          confirm={label}
          run={run}
          onClose={() => setOpen(false)}
        >
          <p>
            {published
              ? "Its public page closes and nobody new can apply. People who already applied stay in hiring. You can publish it again."
              : "Anyone can read it on the public job board and apply."}
          </p>
        </ConfirmDialog>
      ) : null}
    </>
  );
}
