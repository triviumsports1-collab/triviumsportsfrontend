"use client";

import { useState } from "react";
import { useToast } from "@/components/saas/toast";
import { approveTimesheetAction, rejectTimesheetAction } from "@/lib/saas/actions";
import type { QueryCategory, Timesheet } from "@/lib/api/types";
import { QUERY_CATEGORIES } from "@/lib/saas/review-thread";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

const MIN_REASON = 10;

/** Approve one submitted entry, or send it back with a reason. `about` names the coach. */
export function TimesheetReview({ timesheet, about, queries = false }: { timesheet: Timesheet; about: string; queries?: boolean }) {
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [category, setCategory] = useState<QueryCategory | "">("");
  const [pending, setPending] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const flagged = (timesheet.flags?.length ?? 0) > 0;
  const reasonId = `reject-reason-${timesheet.id}`;
  const reasonTooShort = reason.trim().length < MIN_REASON;
  return (
    <div className="flex max-w-md flex-wrap gap-2">
      {error ? <p role="alert" className="w-full text-sm text-red-700">{error}</p> : null}
      {!rejecting ? (
        <>
          {flagged ? (
            <label className="flex min-h-11 w-full items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(event) => setAcknowledged(event.target.checked)}
                className="size-5"
              />
              I have checked the flags on this entry
            </label>
          ) : null}
          <button
            type="button"
            disabled={pending || (flagged && !acknowledged)}
            className={primaryButton}
            onClick={async () => {
              setPending(true);
              setError(null);
              const result = await approveTimesheetAction(timesheet.id, timesheet.version, acknowledged);
              setPending(false);
              if (result.ok) toast(`Hours approved for ${about}.`);
              else setError(result.problem?.detail ?? "Could not approve this entry");
            }}
          >
            {pending ? "Approving…" : "Approve"}
          </button>
          <button
            type="button"
            disabled={pending}
            className={outlineButton}
            onClick={() => {
              setError(null);
              setRejecting(true);
            }}
          >
            Send back
          </button>
        </>
      ) : (
        <form
          className="grid w-full gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            if (reasonTooShort) return;
            setPending(true);
            setError(null);
            const result = await rejectTimesheetAction(timesheet.id, reason.trim(), timesheet.version, category || undefined);
            setPending(false);
            if (!result.ok) {
              setError(result.problem?.detail ?? "Could not send back");
              return;
            }
            toast(`Sent back to ${about}.`);
            setRejecting(false);
            setReason("");
            setCategory("");
          }}
        >
          {queries ? (
            <label className="text-sm font-medium">
              What is the question about?
              <select
                value={category}
                required
                onChange={(event) => setCategory(event.target.value as QueryCategory | "")}
                className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3"
              >
                <option value="">Choose…</option>
                {QUERY_CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label htmlFor={reasonId} className="text-sm font-medium">
            {queries ? "Your question (the coach will see this and answer it)" : "Reason for sending back (the coach will see this)"}
          </label>
          <textarea
            id={reasonId}
            value={reason}
            maxLength={512}
            required
            onChange={(event) => setReason(event.target.value)}
            className="min-h-20 w-full rounded-xl border border-line px-3 py-2 text-sm"
          />
          {reason.length > 0 && reasonTooShort ? (
            <p className="text-sm text-ink-muted">Please give at least {MIN_REASON} characters.</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pending || reasonTooShort}
              className="min-h-11 rounded-full bg-ink px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {pending ? "Sending…" : "Confirm send back"}
            </button>
            <button
              type="button"
              className={outlineButton}
              onClick={() => {
                setRejecting(false);
                setReason("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
