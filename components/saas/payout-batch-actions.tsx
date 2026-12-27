"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PayoutBatch } from "@/lib/api/types";
import { decidePayoutBatchAction } from "@/lib/saas/actions";
import { formatMinor } from "@/lib/saas/money";

/** Approve (second person) or cancel while calculated; download the CSV once approved. */
export function PayoutBatchActions({ batch }: { batch: PayoutBatch }) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "cancel") {
    setPending(true);
    setError(null);
    const result = await decidePayoutBatchAction({ batchId: batch.id, decision, reason: reason.trim() });
    setPending(false);
    if (!result.ok) {
      setError(result.problem?.detail ?? "Could not save the decision");
      return;
    }
    setCancelling(false);
  }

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
  const waiting = batch.status === "CALCULATED";
  return (
    <div className="grid gap-3 text-sm">
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
      {waiting ? (
        <p className="text-ink-muted">
          {batch.calculatedByMe
            ? "You calculated this batch, so another finance person has to approve it."
            : "Check the amounts below, then approve or cancel the batch."}{" "}
          Payment buttons appear next to each coach once it is approved.
        </p>
      ) : null}
      {cancelling ? (
        <div className="grid max-w-md gap-1">
          <label htmlFor="cancel-reason" className="font-medium">
            Why is it cancelled?
          </label>
          <input
            id="cancel-reason"
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
            maxLength={1024}
            className="min-h-11 rounded-xl border border-line bg-white px-3"
          />
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {waiting && !batch.calculatedByMe && !cancelling ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => decide("approve")}
            className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
          >
            Approve {formatMinor(batch.totalMinor, batch.currency)}
          </button>
        ) : null}
        {waiting ? (
          <button
            type="button"
            disabled={pending || (cancelling && reason.trim().length < 5)}
            onClick={() => (cancelling ? decide("cancel") : setCancelling(true))}
            className="min-h-11 rounded-full border border-line px-4 font-medium disabled:opacity-60"
          >
            {cancelling ? "Confirm cancel" : "Cancel batch"}
          </button>
        ) : null}
        {cancelling ? (
          <button
            type="button"
            onClick={() => setCancelling(false)}
            className="min-h-11 rounded-full border border-line px-4 font-medium"
          >
            Keep it
          </button>
        ) : null}
        {!waiting ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void download()}
            className="min-h-11 rounded-full border border-line bg-white px-4 font-semibold disabled:opacity-60"
          >
            {pending ? "Exporting…" : "Download CSV"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
