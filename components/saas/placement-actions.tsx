"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ReadinessPanel, readGateOverride, useReadiness } from "@/components/saas/readiness-panel";
import { useToast } from "@/components/saas/toast";
import type { PlacementImpact, PlacementState, ShiftHandling } from "@/lib/api/types";
import {
  editPlacementAction,
  endPlacementWithShiftsAction,
  pausePlacementAction,
  placementImpactAction,
  resumePlacementAction,
  transferPlacementAction,
  type PlacementResult,
} from "@/lib/saas/placement-actions";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

type Mode = "pause" | "resume" | "change" | "move" | "end";

type Option = { id: string; label: string };

/**
 * Trivium's placement changes: pause, resume, change, move and end. Each change first shows what it would touch
 * (sessions, open hours), then asks for a reason. The coach and the club are told after it is saved.
 */
export function PlacementActions({
  placementId,
  coachUserId,
  state,
  rowVersion,
  startsOn,
  endsOn,
  organizationId,
  roleCode,
  notes,
  roles,
  clubs,
  colleagues,
}: {
  placementId: string;
  /** For the readiness checks at a new club when moving. */
  coachUserId: string | null;
  state: PlacementState | null;
  rowVersion: number;
  startsOn: string | null;
  endsOn: string | null;
  organizationId: string;
  roleCode: string | null;
  notes: string | null;
  roles: { code: string; label: string }[];
  clubs: Option[];
  /** Coaches placed at the same club now, who can take sessions over. */
  colleagues: Option[];
}) {
  const [mode, setMode] = useState<Mode | null>(null);
  if (state === "ENDED") {
    return <p className="text-sm text-ink-muted">This placement has ended. Place the coach again to start a new one.</p>;
  }
  const choices: { mode: Mode; label: string }[] = [
    { mode: "pause", label: "Pause" },
    { mode: "resume", label: "Resume" },
    { mode: "change", label: "Change" },
    { mode: "move", label: "Move" },
    { mode: "end", label: "End" },
  ];
  return (
    <section aria-labelledby="placement-actions" className="grid gap-4 rounded-2xl border border-line bg-white p-4">
      <h2 id="placement-actions" className="text-lg font-semibold">
        Change this placement
      </h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a change">
        {choices.map((choice) => (
          <button
            key={choice.mode}
            type="button"
            aria-pressed={mode === choice.mode}
            onClick={() => setMode(mode === choice.mode ? null : choice.mode)}
            className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
              mode === choice.mode ? "border-brand bg-brand text-ink" : "border-line bg-white text-ink hover:border-brand"
            }`}
          >
            {choice.label}
          </button>
        ))}
      </div>
      {mode === "pause" ? <PauseForm placementId={placementId} startsOn={startsOn} endsOn={endsOn} colleagues={colleagues} onDone={() => setMode(null)} /> : null}
      {mode === "resume" ? <ResumeForm placementId={placementId} onDone={() => setMode(null)} /> : null}
      {mode === "change" ? (
        <ChangeForm
          placementId={placementId}
          rowVersion={rowVersion}
          startsOn={startsOn}
          endsOn={endsOn}
          roleCode={roleCode}
          notes={notes}
          roles={roles}
          onDone={() => setMode(null)}
        />
      ) : null}
      {mode === "move" ? (
        <MoveForm
          placementId={placementId}
          coachUserId={coachUserId}
          startsOn={startsOn}
          organizationId={organizationId}
          roles={roles}
          clubs={clubs}
          colleagues={colleagues}
          onDone={() => setMode(null)}
        />
      ) : null}
      {mode === "end" ? <EndForm placementId={placementId} startsOn={startsOn} colleagues={colleagues} onDone={() => setMode(null)} /> : null}
    </section>
  );
}

const input = "min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm";
const label = "grid gap-1 text-sm font-medium text-ink";

function useSubmit(onDone: () => void, saved: string) {
  const router = useRouter();
  const toast = useToast();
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
    toast(saved);
    if (after) after(result);
    else {
      onDone();
      router.refresh();
    }
  }
  return { pending, error, run };
}

function Reason() {
  return (
    <label className={label}>
      Reason (staff only; the coach and club are not shown it)
      <input name="reason" required minLength={3} maxLength={255} className={input} />
    </label>
  );
}

function Actions({ pending, verb }: { pending: boolean; verb: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${primaryButton} justify-self-start`}
    >
      {pending ? "Saving…" : verb}
    </button>
  );
}

function Problem({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {error}
    </p>
  ) : null;
}

/** Loads the impact for the dates chosen, and the choice of what happens to sessions in that range. */
function ImpactPanel({
  placementId,
  action,
  on,
  until,
  allowMove,
  colleagues,
}: {
  placementId: string;
  action: "PAUSE" | "END" | "TRANSFER";
  on: string;
  until?: string;
  allowMove?: boolean;
  colleagues: Option[];
}) {
  const [impact, setImpact] = useState<PlacementImpact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [handling, setHandling] = useState<ShiftHandling | "">("");
  const [checked, setChecked] = useState("");
  const key = `${action}|${on}|${until ?? ""}`;

  async function check() {
    if (!on) return;
    setLoading(true);
    const result = await placementImpactAction(placementId, action, on, until || undefined);
    setLoading(false);
    setChecked(key);
    if (result.ok) {
      setImpact(result.impact);
      setError(null);
    } else {
      setImpact(null);
      setError(result.detail);
    }
  }

  const stale = checked !== key;
  const shifts = impact?.futureShifts.length ?? 0;
  return (
    <div className="grid gap-3 rounded-2xl border border-line bg-canvas p-3">
      <button
        type="button"
        onClick={check}
        disabled={!on || loading}
        className={`${outlineButton} justify-self-start`}
      >
        {loading ? "Checking…" : stale ? "Check what this affects" : "Check again"}
      </button>
      {error ? <p className="text-sm text-red-800">{error}</p> : null}
      {impact && !stale ? (
        <div className="grid gap-2 text-sm text-ink">
          <ul className="grid gap-1">
            <li>
              {shifts === 0 ? "No scheduled sessions" : `${shifts} scheduled session${shifts === 1 ? "" : "s"}`} in that range
            </li>
            <li>{impact.openEntries.length} open hour entries · {impact.settledEntries.length} approved or invoiced</li>
            {impact.openClockSession ? <li>The coach is clocked in now.</li> : null}
            {impact.unpaidEntries > 0 ? <li>{impact.unpaidEntries} earlier entries are still to be paid; they are not affected.</li> : null}
          </ul>
          {impact.blockedReason ? (
            <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">{impact.blockedReason}</p>
          ) : null}
          {shifts > 0 ? (
            <fieldset className="grid gap-2">
              <legend className="font-medium">What happens to those sessions?</legend>
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" name="shiftHandling" value="CANCEL" checked={handling === "CANCEL"} onChange={() => setHandling("CANCEL")} />
                Cancel them
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" name="shiftHandling" value="REASSIGN" checked={handling === "REASSIGN"} onChange={() => setHandling("REASSIGN")} />
                Give them to another coach at this club
              </label>
              {allowMove ? (
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="shiftHandling" value="MOVE" checked={handling === "MOVE"} onChange={() => setHandling("MOVE")} />
                  Keep them with this coach (same club only)
                </label>
              ) : null}
              {action === "END" ? (
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="shiftHandling" value="KEEP" checked={handling === "KEEP"} onChange={() => setHandling("KEEP")} />
                  Leave them as they are
                </label>
              ) : null}
              {handling === "REASSIGN" ? (
                colleagues.length === 0 ? (
                  <p className="text-ink-muted">No other coach is placed at this club now. Choose another option.</p>
                ) : (
                  <label className={label}>
                    Coach who takes them
                    <select name="reassignToCoachUserId" required defaultValue="" className={input}>
                      <option value="" disabled>
                        Choose a coach
                      </option>
                      {colleagues.map((colleague) => (
                        <option key={colleague.id} value={colleague.id}>
                          {colleague.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )
              ) : null}
            </fieldset>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function shiftChoice(data: FormData) {
  const value = String(data.get("shiftHandling") ?? "");
  const shiftHandling = (["CANCEL", "REASSIGN", "MOVE", "KEEP"] as const).find((option) => option === value);
  return { shiftHandling, reassignToCoachUserId: String(data.get("reassignToCoachUserId") ?? "") || undefined };
}

function PauseForm({
  placementId,
  startsOn,
  endsOn,
  colleagues,
  onDone,
}: {
  placementId: string;
  startsOn: string | null;
  endsOn: string | null;
  colleagues: Option[];
  onDone: () => void;
}) {
  const { pending, error, run } = useSubmit(onDone, "Placement paused.");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(() =>
          pausePlacementAction(placementId, {
            startsOn: from,
            endsOn: to || undefined,
            reason: String(data.get("reason") ?? "").trim(),
            ...shiftChoice(data),
          }),
        );
      }}
    >
      <Problem error={error} />
      <p className="text-sm text-ink-muted">No new sessions or hours can be added for paused days. Hours already approved still invoice and pay.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          First paused day
          <input type="date" required min={startsOn ?? undefined} max={endsOn ?? undefined} value={from} onChange={(e) => setFrom(e.target.value)} className={input} />
        </label>
        <label className={label}>
          Last paused day (leave empty for until further notice)
          <input type="date" min={from || undefined} max={endsOn ?? undefined} value={to} onChange={(e) => setTo(e.target.value)} className={input} />
        </label>
      </div>
      <ImpactPanel placementId={placementId} action="PAUSE" on={from} until={to} colleagues={colleagues} />
      <Reason />
      <Actions pending={pending} verb="Pause placement" />
    </form>
  );
}

function ResumeForm({ placementId, onDone }: { placementId: string; onDone: () => void }) {
  const { pending, error, run } = useSubmit(onDone, "Placement resumed.");
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(() =>
          resumePlacementAction(placementId, {
            effectiveOn: String(data.get("effectiveOn")),
            reason: String(data.get("reason") ?? "").trim(),
          }),
        );
      }}
    >
      <Problem error={error} />
      <label className={label}>
        First working day again
        <input type="date" name="effectiveOn" required className={input} />
      </label>
      <Reason />
      <Actions pending={pending} verb="Resume placement" />
    </form>
  );
}

function ChangeForm({
  placementId,
  rowVersion,
  startsOn,
  endsOn,
  roleCode,
  notes,
  roles,
  onDone,
}: {
  placementId: string;
  rowVersion: number;
  startsOn: string | null;
  endsOn: string | null;
  roleCode: string | null;
  notes: string | null;
  roles: { code: string; label: string }[];
  onDone: () => void;
}) {
  const { pending, error, run } = useSubmit(onDone, "Placement changed.");
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const newEnd = String(data.get("endsOn") ?? "");
        const clear = data.get("clearEndsOn") === "on";
        void run(() =>
          editPlacementAction(placementId, rowVersion, {
            roleCode: String(data.get("roleCode") ?? "") || undefined,
            notes: String(data.get("notes") ?? ""),
            endsOn: !clear && newEnd !== (endsOn ?? "") ? newEnd : undefined,
            clearEndsOn: clear,
            reason: String(data.get("reason") ?? "").trim(),
          }),
        );
      }}
    >
      <Problem error={error} />
      <label className={label}>
        Role
        <select name="roleCode" defaultValue={roleCode ?? ""} className={input}>
          <option value="">No role set</option>
          {roles.map((role) => (
            <option key={role.code} value={role.code}>
              {role.label}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        Last working day
        <input type="date" name="endsOn" defaultValue={endsOn ?? ""} min={startsOn ?? undefined} className={input} />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
        <input type="checkbox" name="clearEndsOn" /> No end date
      </label>
      <label className={label}>
        Staff notes (never shown to the coach or club)
        <textarea name="notes" defaultValue={notes ?? ""} maxLength={1000} rows={3} className="w-full rounded-xl border border-line px-3 py-2 text-sm" />
      </label>
      <p className="text-xs text-ink-muted">Venues are set on the club&apos;s Venues page.</p>
      <Reason />
      <Actions pending={pending} verb="Save changes" />
    </form>
  );
}

function MoveForm({
  placementId,
  coachUserId,
  startsOn,
  organizationId,
  roles,
  clubs,
  colleagues,
  onDone,
}: {
  placementId: string;
  coachUserId: string | null;
  startsOn: string | null;
  organizationId: string;
  roles: { code: string; label: string }[];
  clubs: Option[];
  colleagues: Option[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [club, setClub] = useState(organizationId);
  const [on, setOn] = useState("");
  // The new club's checks apply from the move date.
  const readiness = useReadiness(coachUserId, club, on);
  const { pending, error, run } = useSubmit(onDone, "Coach moved.");
  // One key per open dialog: a retry or double click cannot move the coach twice.
  const [key] = useState(() => `move-${crypto.randomUUID()}`);
  const sameClub = club === organizationId;
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(
          () =>
            transferPlacementAction(placementId, key, {
              toOrganizationId: club,
              effectiveOn: on,
              endsOn: String(data.get("endsOn") ?? "") || undefined,
              roleCode: String(data.get("roleCode") ?? "") || undefined,
              reason: String(data.get("reason") ?? "").trim(),
              carryOverEntries: sameClub && data.get("carryOver") === "on",
              override: readGateOverride(data, readiness.report),
              ...shiftChoice(data),
            }),
          (result) => {
            onDone();
            if (result.createdId) router.push(`/dashboard/ops/placements/${result.createdId}`);
            else router.refresh();
          },
        );
      }}
    >
      <Problem error={error} />
      <p className="text-sm text-ink-muted">
        This placement ends the day before the move and a new one starts that day. Rates carry over.
      </p>
      <label className={label}>
        Club
        <select value={club} onChange={(e) => setClub(e.target.value)} className={input}>
          {clubs.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
              {option.id === organizationId ? " (same club: new role)" : ""}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          First day at the new placement
          <input type="date" required min={startsOn ?? undefined} value={on} onChange={(e) => setOn(e.target.value)} className={input} />
        </label>
        <label className={label}>
          Last day (optional)
          <input type="date" name="endsOn" min={on || undefined} className={input} />
        </label>
      </div>
      <label className={label}>
        Role
        <select name="roleCode" defaultValue="" className={input}>
          <option value="">{sameClub ? "Keep the current role" : "No role set"}</option>
          {roles.map((role) => (
            <option key={role.code} value={role.code}>
              {role.label}
            </option>
          ))}
        </select>
      </label>
      {sameClub ? (
        <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
          <input type="checkbox" name="carryOver" /> Move open hours from that day to the new placement
        </label>
      ) : null}
      <ImpactPanel placementId={placementId} action="TRANSFER" on={on} allowMove={sameClub} colleagues={colleagues} />
      <ReadinessPanel report={readiness.report} loading={readiness.loading} />
      <Reason />
      <Actions pending={pending} verb="Move coach" />
    </form>
  );
}

function EndForm({
  placementId,
  startsOn,
  colleagues,
  onDone,
}: {
  placementId: string;
  startsOn: string | null;
  colleagues: Option[];
  onDone: () => void;
}) {
  const { pending, error, run } = useSubmit(onDone, "End date saved.");
  const [on, setOn] = useState("");
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(() =>
          endPlacementWithShiftsAction(placementId, {
            endsOn: on,
            reason: String(data.get("reason") ?? "").trim(),
            ...shiftChoice(data),
          }),
        );
      }}
    >
      <Problem error={error} />
      <label className={label}>
        Last working day
        <input type="date" required min={startsOn ?? undefined} value={on} onChange={(e) => setOn(e.target.value)} className={input} />
      </label>
      <ImpactPanel placementId={placementId} action="END" on={on} colleagues={colleagues} />
      <Reason />
      <Actions pending={pending} verb="End placement" />
    </form>
  );
}
