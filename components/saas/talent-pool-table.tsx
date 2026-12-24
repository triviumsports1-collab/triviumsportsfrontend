"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlaceCoachButton } from "@/components/saas/place-coach-button";
import { PlacementTermsFields, readPlacementTerms } from "@/components/saas/placement-terms-fields";
import { ReadinessBadge } from "@/components/saas/readiness-panel";
import type { BulkPlacementResult, Organization, RoleOption, TalentPoolEntry } from "@/lib/api/types";
import { bulkPlacementAction } from "@/lib/saas/placement-actions";

const SOURCES: Record<TalentPoolEntry["sources"][number], string> = {
  INVITATION: "Invited",
  APPLICATION: "Applied",
  CLUB_MEMBER: "Club member, not placed",
  PAST_PLACEMENT: "Placed before",
};

const OUTCOME: Record<BulkPlacementResult["results"][number]["outcome"], string> = {
  PLACED: "Placed",
  WOULD_PLACE: "Ready to place",
  REFUSED: "Not placed",
  AWAITING_RATE_APPROVAL: "Waiting for Finance to approve the rates",
  WOULD_REQUEST_RATES: "Ready; the rates go to Finance for approval",
};

/**
 * The Talent Pool with bulk placement: tick coaches, set the terms once, check (nothing is saved), then place. Each
 * coach is placed or refused on their own; the result says which.
 */
export function TalentPoolTable({
  rows,
  organizations,
  roles,
  initialClub,
  cardRates = false,
  records = false,
}: {
  rows: TalentPoolEntry[];
  organizations: Organization[];
  roles: RoleOption[];
  initialClub?: string;
  cardRates?: boolean;
  /** Compliance records are on: each row links to the coach's records. */
  records?: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<BulkPlacementResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // One key per form: pressing Place again after a lost answer returns the same results.
  const [key, setKey] = useState(() => `bulk-${crypto.randomUUID()}`);
  const names = new Map(rows.map((row) => [row.coachUserId, row.displayName || row.email]));
  const clubs = organizations.map(({ id, name }) => ({ id, name }));
  // Checks that block one or more of the ticked coaches: the bulk form offers one override for them.
  const blocking = [
    ...new Set(rows.filter((row) => selected.has(row.coachUserId)).flatMap((row) => row.blockingChecks ?? [])),
  ];

  function toggle(id: string) {
    setResult(null);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function run(form: HTMLFormElement, dryRun: boolean) {
    if (!form.reportValidity()) return;
    setPending(true);
    setError(null);
    const data = new FormData(form);
    const reason = String(data.get("overrideReason") ?? "").trim();
    const override =
      blocking.length > 0 && data.get("overrideConfirm") === "on" && reason ? { checks: blocking, reason } : undefined;
    const outcome = await bulkPlacementAction(
      { ...readPlacementTerms(data), coachUserIds: [...selected], dryRun, override },
      key,
    );
    setPending(false);
    if (!outcome.ok) {
      setError(outcome.detail);
      return;
    }
    setResult(outcome.result);
    if (!dryRun) {
      setSelected(new Set());
      setKey(`bulk-${crypto.randomUUID()}`);
      router.refresh();
    }
  }

  return (
    <div className="grid gap-4">
      <div className="overflow-x-auto rounded-3xl border border-line bg-white">
        <table className="min-w-full text-left text-sm">
          <caption className="sr-only">Coaches waiting for a club</caption>
          <thead className="border-b border-line bg-canvas text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                <span className="sr-only">Select</span>
              </th>
              <th scope="col" className="px-4 py-3 font-medium">Coach</th>
              <th scope="col" className="px-4 py-3 font-medium">Waiting</th>
              <th scope="col" className="px-4 py-3 font-medium">Why they are here</th>
              <th scope="col" className="px-4 py-3 font-medium">Place</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const name = row.displayName || row.email;
              return (
                <tr key={row.coachUserId} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(row.coachUserId)}
                      onChange={() => toggle(row.coachUserId)}
                      aria-label={`Select ${name}`}
                      className="size-5 accent-brand-deep"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-ink">{row.displayName || "No profile name"}</span>
                      {row.readiness ? (
                        <ReadinessBadge
                          status={row.readiness}
                          title={
                            row.blockingChecks?.length
                              ? `Blocked: ${row.blockingChecks.join(", ").toLowerCase().replaceAll("_", " ")}`
                              : undefined
                          }
                        />
                      ) : null}
                    </span>
                    <span className="block text-xs text-ink-muted">{row.email}</span>
                    {records ? (
                      <Link
                        href={`/dashboard/ops/coaches/${row.coachUserId}/records`}
                        className="inline-flex min-h-11 items-center text-xs font-medium text-brand-deep underline"
                      >
                        Compliance records
                      </Link>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-ink">
                    {row.daysWaiting === 0 ? "Today" : `${row.daysWaiting} day${row.daysWaiting === 1 ? "" : "s"}`}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {row.sources.length === 0 ? "New account" : row.sources.map((source) => SOURCES[source]).join(" · ")}
                    {row.memberOf.length > 0 ? (
                      <span className="block">Member of {row.memberOf.map((club) => club.name).join(", ")}</span>
                    ) : null}
                    {row.lastClubName ? <span className="block">Last club: {row.lastClubName}</span> : null}
                    {row.defaultNotApplied ? (
                      <span className="block text-amber-900">Their invitation&apos;s placement could not be made</span>
                    ) : null}
                    {row.needsReview ? (
                      <Link href="/dashboard/ops/placements/review" className="block font-medium text-amber-900 underline">
                        Placement waiting in Needs review
                      </Link>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <PlaceCoachButton coachId={row.coachUserId} name={name} organizations={organizations} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(event.currentTarget, false);
        }}
        // A check is for the terms as they were: changing anything asks for a new one.
        onChange={() => setResult((current) => (current?.dryRun ? null : current))}
        className="grid gap-4 rounded-3xl border border-line bg-white p-4"
        aria-labelledby="bulk-place"
      >
        <h2 id="bulk-place" className="text-base font-semibold text-ink">
          Place selected coaches ({selected.size})
        </h2>
        <p className="text-sm text-ink-muted">
          Same club, role, dates and rates for everyone ticked. Check first: nothing is saved until you press Place.
          The coaches and the club are emailed once.
        </p>
        <PlacementTermsFields clubs={clubs} roles={roles} initialClub={initialClub} startRequired cardRates={cardRates} />
        {blocking.length > 0 ? (
          <div className="grid gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3">
            <p className="text-sm text-amber-900">
              Some ticked coaches are blocked by {blocking.join(", ").toLowerCase().replaceAll("_", " ")}. Without an
              override they are not placed.
            </p>
            <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="overrideConfirm" /> Override for these coaches
            </label>
            <label className="block text-sm font-medium text-ink">
              Reason for the override
              <textarea
                name="overrideReason"
                minLength={10}
                maxLength={512}
                rows={2}
                className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </label>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
        {result ? (
          <div className="rounded-2xl border border-line bg-canvas p-3 text-sm" role="status">
            <p className="font-semibold text-ink">
              {result.dryRun
                ? `${result.results.length - result.refused} ready, ${result.refused} would not be placed. Nothing saved yet.`
                : `${result.placed} placed, ${result.refused} not placed.`}
            </p>
            <ul className="mt-2 grid gap-1">
              {result.results.map((line) => (
                <li key={line.coachUserId}>
                  <span className="font-medium">{names.get(line.coachUserId) ?? "Coach"}</span>: {OUTCOME[line.outcome]}
                  {line.problem ? ` — ${line.problem}` : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending || selected.size === 0}
            onClick={(event) => {
              const form = event.currentTarget.form;
              if (form) void run(form, true);
            }}
            className="min-h-11 rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink disabled:opacity-60"
          >
            {pending ? "Checking…" : "Check"}
          </button>
          <button
            type="submit"
            disabled={pending || selected.size === 0 || !result?.dryRun}
            className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-ink disabled:opacity-60"
          >
            {pending ? "Placing…" : `Place ${selected.size} coach${selected.size === 1 ? "" : "es"}`}
          </button>
        </div>
      </form>
    </div>
  );
}
