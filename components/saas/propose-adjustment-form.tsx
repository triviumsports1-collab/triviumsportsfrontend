"use client";

import { useState } from "react";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { proposeAdjustmentAction } from "@/lib/saas/actions";
import { parseMajorToMinor } from "@/lib/saas/money";

type Kind = "MINUTES" | "RATE" | "AMOUNT";

const KIND_TEXT: Record<Kind, string> = {
  MINUTES: "Corrected minutes for an entry",
  RATE: "Corrected pay rate for an entry",
  AMOUNT: "A fixed amount (placement or entry)",
};

/**
 * Proposes a pay correction. The person states the facts (minutes, rate or amount) and a reason;
 * the server works out the money from the ledger. Nothing is written until a second finance person
 * approves it.
 */
export function ProposeAdjustmentForm({ defaultTimesheetId }: { defaultTimesheetId?: string }) {
  const [kind, setKind] = useState<Kind>("MINUTES");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<{ detail?: string; fieldErrors?: Record<string, string> } | null>(null);
  const [done, setDone] = useState<string | null>(null);

  return (
    <form
      className="grid max-w-xl gap-3 rounded-2xl border border-line bg-white p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const timesheetId = String(data.get("timesheetId") ?? "").trim();
        const placementId = String(data.get("placementId") ?? "").trim();
        const reason = String(data.get("reason") ?? "").trim();
        setProblem(null);
        setDone(null);
        const input: Parameters<typeof proposeAdjustmentAction>[0] = { kind, reason };
        if (timesheetId) input.timesheetId = timesheetId;
        if (kind === "AMOUNT" && placementId) input.placementId = placementId;
        if (kind === "MINUTES") {
          const minutes = Number(data.get("newMinutes"));
          if (!Number.isInteger(minutes) || minutes < 0) {
            setProblem({ detail: "Enter the corrected minutes as a whole number" });
            return;
          }
          input.newMinutes = minutes;
        }
        if (kind === "RATE") {
          const rate = parseMajorToMinor(String(data.get("newRate") ?? ""));
          if (rate === null || rate < 0) {
            setProblem({ detail: "Enter the corrected hourly pay rate, for example 28.00" });
            return;
          }
          input.newRateMinorPerHour = rate;
        }
        if (kind === "AMOUNT") {
          const amount = parseMajorToMinor(String(data.get("amount") ?? ""));
          if (amount === null || amount === 0) {
            setProblem({ detail: "Enter an amount other than zero, for example 15.00 or -14.25" });
            return;
          }
          input.amountMinor = amount;
        }
        setPending(true);
        const result = await proposeAdjustmentAction(input);
        setPending(false);
        if (!result.ok) {
          setProblem({ detail: result.problem?.detail, fieldErrors: result.fieldErrors });
          return;
        }
        form.reset();
        setDone("Proposed. A second finance person must approve it before it counts.");
      }}
    >
      <h2 className="text-base font-semibold">Propose a correction</h2>
      <ProblemAlert detail={problem?.detail} fieldErrors={problem?.fieldErrors} />
      {done ? (
        <p role="status" className="rounded-xl border border-brand bg-canvas px-3 py-2 text-sm">
          {done}
        </p>
      ) : null}
      <label htmlFor="adj-kind" className="text-sm font-medium">
        What is being corrected
      </label>
      <select
        id="adj-kind"
        value={kind}
        onChange={(event) => setKind(event.currentTarget.value as Kind)}
        className="min-h-11 rounded-xl border border-line bg-white px-3"
      >
        {(Object.keys(KIND_TEXT) as Kind[]).map((value) => (
          <option key={value} value={value}>
            {KIND_TEXT[value]}
          </option>
        ))}
      </select>
      <label htmlFor="adj-timesheet" className="text-sm font-medium">
        Entry id {kind === "AMOUNT" ? "(optional)" : ""}
      </label>
      <input
        id="adj-timesheet"
        name="timesheetId"
        defaultValue={defaultTimesheetId}
        required={kind !== "AMOUNT"}
        className="min-h-11 rounded-xl border border-line px-3 font-mono text-xs"
      />
      {kind === "AMOUNT" ? (
        <>
          <label htmlFor="adj-placement" className="text-sm font-medium">
            Placement id (if no entry)
          </label>
          <input id="adj-placement" name="placementId" className="min-h-11 rounded-xl border border-line px-3 font-mono text-xs" />
          <label htmlFor="adj-amount" className="text-sm font-medium">
            Amount (use a minus sign to take money back)
          </label>
          <input id="adj-amount" name="amount" inputMode="decimal" required className="min-h-11 rounded-xl border border-line px-3" />
        </>
      ) : null}
      {kind === "MINUTES" ? (
        <>
          <label htmlFor="adj-minutes" className="text-sm font-medium">
            Correct paid minutes for the entry
          </label>
          <input
            id="adj-minutes"
            name="newMinutes"
            type="number"
            min={0}
            max={960}
            step={1}
            required
            className="min-h-11 rounded-xl border border-line px-3"
          />
        </>
      ) : null}
      {kind === "RATE" ? (
        <>
          <label htmlFor="adj-rate" className="text-sm font-medium">
            Correct hourly pay rate
          </label>
          <input id="adj-rate" name="newRate" inputMode="decimal" required className="min-h-11 rounded-xl border border-line px-3" />
        </>
      ) : null}
      <label htmlFor="adj-reason" className="text-sm font-medium">
        Reason (shown to the coach)
      </label>
      <textarea
        id="adj-reason"
        name="reason"
        required
        minLength={10}
        maxLength={1024}
        rows={3}
        className="rounded-xl border border-line px-3 py-2"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 justify-self-start rounded-full bg-brand px-5 text-sm font-semibold text-ink disabled:opacity-60"
      >
        {pending ? "Proposing…" : "Propose correction"}
      </button>
    </form>
  );
}
