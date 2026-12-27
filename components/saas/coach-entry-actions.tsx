"use client";

import { useId, useState } from "react";
import { ConfirmDialog } from "@/components/saas/confirm-dialog";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import type { Timesheet } from "@/lib/api/types";
import { disputeTimesheetAction, withdrawTimesheetAction } from "@/lib/saas/actions";
import { describeHours } from "@/lib/saas/time-format";
import { outlineButton } from "@/lib/ui-classes";

const MIN_REASON = 10;

/** Withdraw (draft or submitted) and dispute (declined, once). Shown when the review workflow is on. */
export function CoachEntryActions({ timesheet }: { timesheet: Timesheet }) {
  const toast = useToast();
  const reasonId = useId();
  const [open, setOpen] = useState<"withdraw" | "dispute" | null>(null);
  const [reason, setReason] = useState("");
  const canWithdraw = timesheet.status === "DRAFT" || timesheet.status === "SUBMITTED";
  const canDispute = timesheet.status === "REJECTED" && !timesheet.disputeReason;
  if (!canWithdraw && !canDispute) return null;
  const entry = describeHours(timesheet);

  async function withdraw() {
    const result = await withdrawTimesheetAction(timesheet.id, timesheet.version);
    if (!result.ok) return <ProblemAlert detail={result.problem?.detail ?? "Could not withdraw. Try again."} />;
    setOpen(null);
    toast("Entry withdrawn.");
    return null;
  }

  async function dispute() {
    const result = await disputeTimesheetAction(timesheet.id, reason.trim(), timesheet.version);
    if (!result.ok) return <ProblemAlert detail={result.problem?.detail ?? "Could not send the dispute. Try again."} />;
    setOpen(null);
    toast("Dispute sent to Trivium.");
    return null;
  }

  return (
    <>
      <button
        type="button"
        className={`${outlineButton} justify-self-start`}
        aria-label={`${canWithdraw ? "Withdraw" : "Dispute"}: ${entry}`}
        onClick={() => setOpen(canWithdraw ? "withdraw" : "dispute")}
      >
        {canWithdraw ? "Withdraw" : "Dispute"}
      </button>
      {open === "withdraw" ? (
        <ConfirmDialog eyebrow={entry} title="Withdraw this entry?" confirm="Withdraw" run={withdraw} onClose={() => setOpen(null)}>
          <p>It stays on record, but it will not be approved or paid. If you worked these hours, you have to enter them again.</p>
        </ConfirmDialog>
      ) : null}
      {open === "dispute" ? (
        <ConfirmDialog
          eyebrow={entry}
          title="Dispute this decision?"
          confirm="Send dispute"
          ready={reason.trim().length >= MIN_REASON}
          run={dispute}
          onClose={() => setOpen(null)}
        >
          <p>Trivium looks at the entry and decides. You can dispute an entry once.</p>
          <label htmlFor={reasonId} className="block font-medium text-ink">
            Why the decision is wrong
          </label>
          <textarea
            id={reasonId}
            value={reason}
            maxLength={1024}
            required
            aria-describedby={`${reasonId}-hint`}
            onChange={(event) => setReason(event.target.value)}
            className="min-h-24 w-full rounded-xl border border-line px-3 py-2 text-base text-ink"
          />
          <p id={`${reasonId}-hint`}>At least {MIN_REASON} characters. Trivium and the club will see this.</p>
        </ConfirmDialog>
      ) : null}
    </>
  );
}
