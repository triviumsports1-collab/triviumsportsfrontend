import type { UnpaidClubWork } from "@/lib/api/types";
import { unpaidItemText } from "@/lib/saas/margin-text";
import { formatMinor } from "@/lib/saas/money";

/** Says which pay in a batch clubs have not covered yet. It never blocks the batch. */
export function UnpaidClubWarning({ work, currency }: { work: UnpaidClubWork; currency: string }) {
  if (work.clubs.length === 0) return null;
  return (
    <section
      aria-labelledby="unpaid-club-work"
      className="grid gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-ink"
    >
      <div className="grid gap-1">
        <h2 id="unpaid-club-work" className="text-base font-semibold">
          Warning: clubs have not paid for {formatMinor(work.totalMinor, currency)} of this batch
        </h2>
        <p>Trivium pays the coaches from its own money until these clubs pay. You can still continue.</p>
      </div>
      <ul className="grid gap-3">
        {work.clubs.map((club, index) => (
          <li key={index} className="grid gap-1 border-t border-amber-300 pt-3">
            <p className="flex flex-wrap items-baseline justify-between gap-2 font-semibold">
              <span>{club.clubName}</span>
              <span className="tabular-nums">{formatMinor(club.payMinor, currency)}</span>
            </p>
            <ul className="grid gap-1">
              {club.items.map((item, itemIndex) => (
                <li key={itemIndex} className="flex flex-wrap items-baseline justify-between gap-2">
                  <span>{unpaidItemText(item)}</span>
                  <span className="tabular-nums">{formatMinor(item.payMinor, currency)}</span>
                </li>
              ))}
            </ul>
            {club.owedMinor > 0 ? (
              <p className={club.overLimit ? "font-semibold text-red-800" : undefined}>
                {club.overLimit ? "High balance: " : ""}
                {club.clubName} owes {formatMinor(club.owedMinor, currency)} on open invoices.
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
