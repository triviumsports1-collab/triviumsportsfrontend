"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmAction, outcomeOf, ReasonAction } from "@/components/saas/decide";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { PayoutBatch } from "@/lib/api/types";
import { decidePayoutBatchAction } from "@/lib/saas/actions";
import { formatMinor } from "@/lib/saas/money";
import { formatDateRange } from "@/lib/saas/time-format";
import { outlineButton } from "@/lib/ui-classes";

/** Approve (second person) or cancel while calculated; download the CSV once approved. */
export function PayoutBatchActions({ batch }: { batch: PayoutBatch }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/ops/payout-export?batchId=${batch.id}`, { cache: "no-store" });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(payload?.detail ?? "Could not export this batch");
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `payout-batch-${batch.periodStartsOn}-${batch.currency}-run${batch.runNo}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      router.refresh();
    } catch {
      setError("Could not export this batch");
    } finally {
      setPending(false);
    }
  }

  if (batch.status === "CANCELLED") return null;
  if (batch.status !== "CALCULATED") {
    return (
      <div className="grid justify-items-start gap-3">
        <ProblemAlert detail={error} />
        <button type="button" disabled={pending} onClick={() => void download()} className={outlineButton}>
          {pending ? "Exporting…" : "Download CSV"}
        </button>
      </div>
    );
  }
  const total = formatMinor(batch.totalMinor, batch.currency);
  const coaches = `${batch.lineCount} ${batch.lineCount === 1 ? "coach" : "coaches"}`;
  const about = `Payout ${formatDateRange(batch.periodStartsOn, batch.periodEndsOn)}, run ${batch.runNo}`;
  const uncovered = batch.unpaidClubWork?.clubs.length ? formatMinor(batch.unpaidClubWork.totalMinor, batch.currency) : null;
  return (
    <div className="grid gap-3 text-sm">
      <p className="text-ink-muted">
        {batch.calculatedByMe
          ? "You calculated this batch, so another finance person has to approve it."
          : "Check the amounts below, then approve or cancel the batch."}{" "}
        Payment buttons appear next to each coach once it is approved.
      </p>
      <div className="flex flex-wrap gap-2">
        {batch.calculatedByMe ? null : (
          <ConfirmAction
            label={`Approve ${total}`}
            about={about}
            title={`Approve ${total} for ${coaches}?`}
            confirm="Approve batch"
            typeWord="APPROVE"
            done="Batch approved. The coaches can be paid now."
            run={async () => outcomeOf(await decidePayoutBatchAction({ batchId: batch.id, decision: "approve" }))}
          >
            <p>
              The amounts are final and the coaches can be paid. An approved batch cannot be cancelled. Approving moves no money by
              itself.
            </p>
            {uncovered ? (
              <p className="font-medium text-ink">Clubs have not paid for {uncovered} of it yet, so Trivium pays that from its own money.</p>
            ) : null}
          </ConfirmAction>
        )}
        <ReasonAction
          label="Cancel batch"
          about={about}
          title={`Cancel this batch of ${total}?`}
          question="Why is it cancelled?"
          most={1024}
          done="Batch cancelled."
          run={async (reason) => outcomeOf(await decidePayoutBatchAction({ batchId: batch.id, decision: "cancel", reason }))}
        >
          Nobody is paid from it. The same pay can be calculated again from its pay period.
        </ReasonAction>
      </div>
    </div>
  );
}
