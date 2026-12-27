"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ConfirmAction } from "@/components/saas/decide";
import { inputClass as field } from "@/components/saas/field";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { DataTable } from "@/components/saas/data-table";
import { StatusBadge } from "@/components/saas/status-badge";
import { useToast } from "@/components/saas/toast";
import type { CoachOption, RateCard, RateCardVersion, RateImpactLine, RatePreview, RateScope } from "@/lib/api/types";
import { personLabel } from "@/lib/saas/labels";
import { searchCoachesAction } from "@/lib/saas/lookup-actions";
import { formatRate, parseMajorToMinor } from "@/lib/saas/money";
import {
  createRateCardAction,
  decideRateVersionAction,
  previewRateVersionAction,
  proposeRateVersionAction,
  type ProposedRates,
} from "@/lib/saas/rate-card-actions";
import { momentText } from "@/lib/saas/payment-text";
import { rateVersionBadge, statusBadge } from "@/lib/saas/status";
import { formatDate, formatDateRange } from "@/lib/saas/time-format";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

const labelClass = "block text-sm font-medium text-ink";

export const SCOPE_LABEL: Record<RateScope, string> = {
  PLATFORM: "Standard card (every club and coach)",
  ORGANIZATION: "One club",
  COACH: "One coach",
  COACH_AT_ORGANIZATION: "One coach at one club",
};

/** The card's place in the precedence: who it applies to. */
export function cardTarget(card: Pick<RateCard, "scope" | "organizationName" | "coachName">): string {
  switch (card.scope) {
    case "PLATFORM":
      return "Every club and coach";
    case "ORGANIZATION":
      return card.organizationName ?? "Club";
    case "COACH":
      return card.coachName ?? "Coach";
    default:
      return `${card.coachName ?? "Coach"} at ${card.organizationName ?? "club"}`;
  }
}

/** The placements a change moves, from and to. */
export function ImpactTable({ impact }: { impact: RateImpactLine[] }) {
  if (impact.length === 0) {
    return <p className="text-sm text-ink-muted">No placement on the card rates moves with this change.</p>;
  }
  return (
    <DataTable
      label="Placements this change moves"
      columns={[{ label: "Coach" }, { label: "Club" }, { label: "From" }, { label: "Club rate", right: true }, { label: "Coach rate", right: true }]}
    >
      {impact.map((line) => (
        <tr key={line.placementId} className="border-b border-line last:border-0">
          <td className="px-4 py-2">{line.coachName ?? "Coach"}</td>
          <td className="px-4 py-2">{line.clubName ?? "Club"}</td>
          <td className="whitespace-nowrap px-4 py-2">{formatDate(line.effectiveOn)}</td>
          <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">
            {formatRate(line.fromBill, "USD")} to {formatRate(line.toBill, "USD")}
          </td>
          <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">
            {formatRate(line.fromPay, "USD")} to {formatRate(line.toPay, "USD")}
          </td>
        </tr>
      ))}
    </DataTable>
  );
}

/** Rate cards for Finance: create one per scope, propose dated changes with a preview, see every version. */
export function RateCardManager({ cards, clubs }: { cards: RateCard[]; clubs: { id: string; name: string }[] }) {
  return (
    <div className="grid gap-4">
      <CreateCardForm clubs={clubs} />
      {cards.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white p-4 text-sm text-ink-muted">
          No rate cards yet. Start with the standard card, then add club or coach cards where rates differ.
        </p>
      ) : (
        <ul className="grid gap-3">
          {cards.map((card) => (
            <CardItem key={card.id} card={card} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CreateCardForm({ clubs }: { clubs: { id: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<RateScope>("PLATFORM");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [coaches, setCoaches] = useState<CoachOption[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const needsClub = scope === "ORGANIZATION" || scope === "COACH_AT_ORGANIZATION";
  const needsCoach = scope === "COACH" || scope === "COACH_AT_ORGANIZATION";

  function search(value: string) {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    if (value.trim().length < 2) {
      setCoaches([]);
      return;
    }
    timer.current = setTimeout(async () => {
      const result = await searchCoachesAction(value);
      if (result.ok) {
        setCoaches(result.options);
        setError(null);
      } else {
        setError(result.detail);
      }
    }, 250);
  }

  if (!open) {
    return (
      <div>
        <button type="button" onClick={() => setOpen(true)} className={primaryButton}>
          New rate card
        </button>
      </div>
    );
  }

  return (
    <form
      className="grid max-w-xl gap-3 rounded-2xl border border-line bg-white p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const organizationId = String(data.get("organizationId") ?? "");
        const coachUserId = String(data.get("coachUserId") ?? "");
        if ((needsClub && !organizationId) || (needsCoach && !coachUserId)) {
          setError(needsCoach && !coachUserId ? "Pick a coach from the search." : "Pick a club.");
          return;
        }
        setPending(true);
        const result = await createRateCardAction({
          scope,
          organizationId: needsClub ? organizationId : undefined,
          coachUserId: needsCoach ? coachUserId : undefined,
          name: String(data.get("name") ?? "").trim(),
        });
        setPending(false);
        if (!result.ok) {
          setError(result.detail);
          return;
        }
        setOpen(false);
        router.refresh();
      }}
    >
      <h2 className="text-lg font-semibold text-ink">New rate card</h2>
      <ProblemAlert detail={error} />
      <label className={labelClass}>
        Applies to
        <select value={scope} onChange={(e) => setScope(e.target.value as RateScope)} className={field}>
          {(Object.keys(SCOPE_LABEL) as RateScope[]).map((value) => (
            <option key={value} value={value}>
              {SCOPE_LABEL[value]}
            </option>
          ))}
        </select>
      </label>
      {needsClub ? (
        <label className={labelClass}>
          Club
          <select name="organizationId" required className={field} defaultValue="">
            <option value="">Select a club</option>
            {clubs.map((club) => (
              <option key={club.id} value={club.id}>
                {club.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {needsCoach ? (
        <>
          <label className={labelClass}>
            Find a coach (name or email)
            <input value={query} onChange={(e) => search(e.target.value)} className={field} autoComplete="off" />
          </label>
          <label className={labelClass}>
            Coach
            <select name="coachUserId" required className={field} defaultValue="">
              <option value="">{coaches.length ? "Select a coach" : "Search above first"}</option>
              {coaches.map((coach) => (
                <option key={coach.userId} value={coach.userId}>
                  {personLabel(coach.displayName, coach.email)}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : null}
      <label className={labelClass}>
        Name
        <input name="name" required maxLength={120} className={field} placeholder="For example: Standard 2027" />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className={outlineButton}>
          Cancel
        </button>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : "Create card"}
        </button>
      </div>
    </form>
  );
}

function CardItem({ card }: { card: RateCard }) {
  const pendingVersion = card.versions.some((version) => version.status === "PENDING_APPROVAL");
  return (
    <li className="grid gap-3 rounded-2xl border border-line bg-white p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
          {card.name}
          <StatusBadge {...statusBadge(card.status)} />
        </h2>
        <span className="text-ink-muted">{cardTarget(card)}</span>
      </div>
      {card.versions.length === 0 ? (
        <p className="text-ink-muted">No rates yet. Propose the first ones below.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {card.versions.map((version) => (
            <VersionRow key={version.id} version={version} cardName={card.name} />
          ))}
        </ul>
      )}
      {pendingVersion ? (
        <p className="text-ink-muted">A change waits for approval. Propose another once it is decided.</p>
      ) : (
        <ProposeForm cardId={card.id} cardName={card.name} />
      )}
    </li>
  );
}

function VersionRow({ version, cardName }: { version: RateCardVersion; cardName: string }) {
  return (
    <li className="grid gap-1 px-3 py-2">
      <div className="flex flex-wrap justify-between gap-2">
        <span>
          <span className="font-medium">Version {version.versionNo}</span> ·{" "}
          {version.effectiveTo ? formatDateRange(version.effectiveFrom, version.effectiveTo) : `from ${formatDate(version.effectiveFrom)}`}{" "}
          <StatusBadge {...rateVersionBadge(version.status)} />
        </span>
        <span className="tabular-nums text-ink-muted">
          Club {formatRate(version.billMinorPerHour, "USD")} · Coach {formatRate(version.payMinorPerHour, "USD")}
        </span>
      </div>
      <p className="break-words text-ink-muted">
        {version.reason} · proposed {momentText(version.proposedAt)}
        {version.proposedBy ? ` by ${version.proposedBy}` : ""}
        {version.decidedAt ? ` · decided ${momentText(version.decidedAt)}` : ""}
        {version.decidedBy ? ` by ${version.decidedBy}` : ""}
        {version.decisionNote ? ` · “${version.decisionNote}”` : ""}
      </p>
      {version.status === "PENDING_APPROVAL" && !version.mayDecide ? (
        <div>
          <ConfirmAction
            label="Withdraw"
            about={`${cardName}, version ${version.versionNo}`}
            title="Withdraw these rates?"
            confirm="Withdraw rates"
            quiet
            done="Rates withdrawn."
            run={() => decideRateVersionAction(version.id, "withdraw")}
          >
            <p>Nobody can approve them any more. The rates in force stay as they are.</p>
          </ConfirmAction>
        </div>
      ) : null}
    </li>
  );
}

function readRates(form: HTMLFormElement): ProposedRates | string {
  const data = new FormData(form);
  const text = (key: string) => String(data.get(key) ?? "").trim();
  const bill = text("bill") ? parseMajorToMinor(text("bill")) : undefined;
  const pay = text("pay") ? parseMajorToMinor(text("pay")) : undefined;
  if (bill === null || pay === null || (bill ?? 0) < 0 || (pay ?? 0) < 0) {
    return "Enter rates as amounts, for example 45.00";
  }
  if (bill === undefined && pay === undefined) {
    return "Enter a club rate, a coach rate, or both.";
  }
  if (bill !== undefined && pay !== undefined && bill < pay) {
    return "The club rate must be at least the coach rate.";
  }
  return { effectiveFrom: text("effectiveFrom"), billMinorPerHour: bill, payMinorPerHour: pay, reason: text("reason") };
}

function ProposeForm({ cardId, cardName }: { cardId: string; cardName: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<RatePreview | null>(null);

  if (!open) {
    return (
      <div>
        <button type="button" aria-label={`Propose new rates: ${cardName}`} onClick={() => setOpen(true)} className={outlineButton}>
          Propose new rates
        </button>
      </div>
    );
  }

  return (
    <form
      onChange={() => setPreview(null)}
      className="grid max-w-xl gap-3 rounded-xl border border-line bg-canvas p-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const rates = readRates(event.currentTarget);
        if (typeof rates === "string") {
          setError(rates);
          return;
        }
        setPending(true);
        setError(null);
        const result = preview
          ? await proposeRateVersionAction(cardId, rates)
          : await previewRateVersionAction(cardId, rates);
        setPending(false);
        if (!result.ok) {
          setError(result.detail);
          return;
        }
        if (preview) {
          setOpen(false);
          setPreview(null);
          toast("Sent for approval by another finance person.");
          router.refresh();
        } else {
          setPreview(result.value as RatePreview);
        }
      }}
    >
      <ProblemAlert detail={error} />
      <label className={labelClass}>
        Starts on (date the work starts)
        <input name="effectiveFrom" type="date" required className={field} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Club rate (USD / hour, empty: the next card decides)
          <input name="bill" inputMode="decimal" className={field} />
        </label>
        <label className={labelClass}>
          Coach rate (USD / hour, empty: the next card decides)
          <input name="pay" inputMode="decimal" className={field} />
        </label>
      </div>
      <label className={labelClass}>
        Reason
        <input name="reason" required minLength={3} maxLength={512} className={field} />
      </label>
      {preview ? (
        <div className="grid gap-2">
          <p className="font-medium text-ink">
            {preview.placements === 1 ? "1 placement moves" : `${preview.placements} placements move`} with this
            change.
          </p>
          <ImpactTable impact={preview.impact} />
        </div>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setPreview(null);
            setError(null);
          }}
          className={outlineButton}
        >
          Cancel
        </button>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Working…" : preview ? "Send for approval" : "Preview the change"}
        </button>
      </div>
    </form>
  );
}
