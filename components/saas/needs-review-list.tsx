"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ReadinessBadge, ReadinessPanel, readGateOverride } from "@/components/saas/readiness-panel";
import { StatusBadge } from "@/components/saas/status-badge";
import { useToast } from "@/components/saas/toast";
import type { PlacementRequest, ReadinessFlag } from "@/lib/api/types";
import {
  approvePlacementRequestAction,
  cancelPlacementRequestAction,
  overrideReadinessFlagAction,
  type PlacementResult,
} from "@/lib/saas/placement-actions";
import { formatDate, placementDates } from "@/lib/saas/time-format";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

const field = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink";

function useAction() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(work: () => Promise<PlacementResult>, after?: (result: PlacementResult) => void) {
    setPending(true);
    setError(null);
    const result = await work();
    setPending(false);
    if (!result.ok) {
      setError(result.detail ?? "That did not go through. Try again.");
      return;
    }
    if (after) after(result);
    else router.refresh();
  }
  return { pending, error, run, router };
}

function Problem({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {error}
    </p>
  ) : null;
}

/** Blocked default placements, each with Approve (override while still blocked) and Cancel. */
export function NeedsReviewList({ requests, canDecide }: { requests: PlacementRequest[]; canDecide: boolean }) {
  return (
    <ul className="grid gap-3">
      {requests.map((request) => (
        <RequestCard key={request.id} request={request} canDecide={canDecide} />
      ))}
    </ul>
  );
}

function RequestCard({ request, canDecide }: { request: PlacementRequest; canDecide: boolean }) {
  const { pending, error, run, router } = useAction();
  const toast = useToast();
  const [mode, setMode] = useState<"approve" | "cancel" | null>(null);
  const name = request.coachName || request.coachEmail || "Coach";
  return (
    <li className="grid gap-3 rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-ink">
            {name} <span className="font-normal text-ink-muted">at</span> {request.clubName}
          </p>
          <p className="text-sm text-ink-muted">
            {request.roleLabel ? `${request.roleLabel} · ` : ""}{placementDates(request)}
          </p>
        </div>
        {request.readiness ? <ReadinessBadge status={request.readiness.status} /> : null}
      </div>
      {canDecide && mode === null ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode("approve")} className={primaryButton}>
            Approve
          </button>
          <button type="button" onClick={() => setMode("cancel")} className={outlineButton}>
            Cancel request
          </button>
        </div>
      ) : null}
      {mode === "approve" ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const override = readGateOverride(new FormData(event.currentTarget), request.readiness);
            void run(
              () => approvePlacementRequestAction(request.id, override),
              (result) => {
                toast(`${name} is placed at ${request.clubName}.`);
                if (result.createdId) router.push(`/dashboard/ops/placements/${result.createdId}`);
                else router.refresh();
              },
            );
          }}
        >
          <Problem error={error} />
          <ReadinessPanel report={request.readiness} />
          <p className="text-sm text-ink-muted">
            The placement is made on the invitation&apos;s terms. The coach and the club are emailed.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={primaryButton}>
              {pending ? "Placing…" : "Approve and place"}
            </button>
            <button type="button" onClick={() => setMode(null)} className={outlineButton}>
              Back
            </button>
          </div>
        </form>
      ) : null}
      {mode === "cancel" ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
            void run(
              () => cancelPlacementRequestAction(request.id, reason),
              () => {
                toast("Request cancelled.");
                router.refresh();
              },
            );
          }}
        >
          <Problem error={error} />
          <label className="block text-sm font-medium text-ink">
            Reason
            <textarea name="reason" required minLength={3} maxLength={512} rows={2} className={field} />
          </label>
          <p className="text-sm text-ink-muted">No placement is made. The coach stays in the talent pool.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={outlineButton}>
              {pending ? "Cancelling…" : "Cancel request"}
            </button>
            <button type="button" onClick={() => setMode(null)} className={outlineButton}>
              Back
            </button>
          </div>
        </form>
      ) : null}
    </li>
  );
}

/** Open readiness flags; placement staff can lift one with a reason. */
export function ReadinessFlagList({ flags, canDecide }: { flags: ReadinessFlag[]; canDecide: boolean }) {
  return (
    <ul className="grid gap-3">
      {flags.map((flag) => (
        <FlagCard key={flag.id} flag={flag} canDecide={canDecide} />
      ))}
    </ul>
  );
}

const PROBLEM: Record<string, string> = {
  EXPIRED: "Status expired",
  EAD_EXPIRED: "Work permit (EAD) expired",
  NOT_AUTHORIZED: "Not authorized to work",
};

function FlagCard({ flag, canDecide }: { flag: ReadinessFlag; canDecide: boolean }) {
  const { pending, error, run, router } = useAction();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  return (
    <li className="grid gap-3 rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-ink">{flag.coachName || "Coach"}</p>
          <p className="text-sm text-ink-muted">
            {flag.checkLabel}: {PROBLEM[flag.problem] ?? flag.problem} · since {formatDate(flag.flaggedOn)}
          </p>
        </div>
        <StatusBadge
          label={flag.held ? "New shifts on hold" : `Shifts allowed until ${formatDate(flag.graceUntil)}`}
          tone={flag.held ? "problem" : "waiting"}
        />
      </div>
      {canDecide && !open ? (
        <div>
          <button type="button" onClick={() => setOpen(true)} className={outlineButton}>
            Override
          </button>
        </div>
      ) : null}
      {open ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
            void run(
              () => overrideReadinessFlagAction(flag.id, reason),
              () => {
                toast("Check overridden.");
                router.refresh();
              },
            );
          }}
        >
          <Problem error={error} />
          <label className="block text-sm font-medium text-ink">
            Reason for the override
            <textarea name="reason" required minLength={10} maxLength={512} rows={2} className={field} />
            <span className="mt-1 block text-xs text-ink-muted">
              Lifts the flag and any hold until the coach&apos;s record changes. Kept on the audit log.
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={primaryButton}>
              {pending ? "Saving…" : "Override"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className={outlineButton}>
              Back
            </button>
          </div>
        </form>
      ) : null}
    </li>
  );
}
