"use client";

import { useState } from "react";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { addPlacementRateAction } from "@/lib/saas/actions";
import { parseMajorToMinor } from "@/lib/saas/money";

/**
 * Adds an effective-dated rate, or asks for it when a second finance person has to approve. Hours already approved keep
 * the rate frozen at their approval.
 */
export function RateForm({
  placementId,
  startsOn,
  needsApproval,
}: {
  placementId: string;
  startsOn: string | null;
  needsApproval: boolean;
}) {
  const [sent, setSent] = useState(false);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<{ detail?: string; fieldErrors?: Record<string, string> } | null>(null);
  const prefix = `rate-${placementId}`;

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setOpen(true);
          }}
          className="min-h-11 rounded-full border border-line px-4 text-sm font-medium"
        >
          {needsApproval ? "Change rate" : "Add rate"}
        </button>
        <p role="status" className="text-sm text-ink-muted">
          {sent ? "Sent for approval. The current rate stays until another finance person approves it." : ""}
        </p>
      </div>
    );
  }

  return (
    <form
      className="grid max-w-md gap-2 rounded-xl border border-line bg-canvas p-3 text-sm"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const pay = parseMajorToMinor(String(data.get("pay") ?? ""));
        const bill = parseMajorToMinor(String(data.get("bill") ?? ""));
        if (pay === null || bill === null || pay < 0 || bill < 0) {
          setProblem({ detail: "Enter both hourly rates, for example 28.50" });
          return;
        }
        if (bill < pay) {
          setProblem({ detail: "The club rate must be at least the coach rate" });
          return;
        }
        setPending(true);
        const result = await addPlacementRateAction({
          placementId,
          effectiveFrom: String(data.get("effectiveFrom")),
          payMinorPerHour: pay,
          billMinorPerHour: bill,
          reason: String(data.get("reason") ?? "").trim(),
        });
        setPending(false);
        if (!result.ok) {
          setProblem({ detail: result.problem?.detail, fieldErrors: result.fieldErrors });
          return;
        }
        setProblem(null);
        setSent(result.waiting === true);
        setOpen(false);
      }}
    >
      <ProblemAlert detail={problem?.detail} fieldErrors={problem?.fieldErrors} />
      <label htmlFor={`${prefix}-from`} className="font-medium">
        Effective from (date the work starts)
      </label>
      <input
        id={`${prefix}-from`}
        name="effectiveFrom"
        type="date"
        required
        min={startsOn ?? undefined}
        className="min-h-11 rounded-xl border border-line bg-white px-3"
      />
      <label htmlFor={`${prefix}-pay`} className="font-medium">
        Coach pay per hour
      </label>
      <input id={`${prefix}-pay`} name="pay" inputMode="decimal" required className="min-h-11 rounded-xl border border-line bg-white px-3" />
      <label htmlFor={`${prefix}-bill`} className="font-medium">
        Club rate per hour
      </label>
      <input id={`${prefix}-bill`} name="bill" inputMode="decimal" required className="min-h-11 rounded-xl border border-line bg-white px-3" />
      <label htmlFor={`${prefix}-reason`} className="font-medium">
        Reason
      </label>
      <input
        id={`${prefix}-reason`}
        name="reason"
        required
        minLength={5}
        maxLength={512}
        className="min-h-11 rounded-xl border border-line bg-white px-3"
      />
      <p className="text-xs text-ink-muted">
        {needsApproval ? "Another finance person approves the rate before it applies. " : ""}
        Approved hours keep their rate. A back-dated rate needs adjustments for hours already approved.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
        >
          {pending ? "Saving…" : needsApproval ? "Ask for approval" : "Save rate"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-full border border-line px-4 font-medium">
          Cancel
        </button>
      </div>
    </form>
  );
}
