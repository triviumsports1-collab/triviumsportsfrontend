import { Disclosure } from "@/components/saas/disclosure";
import type { FinanceHistoryEntry } from "@/lib/api/types";
import { actionText, whoText } from "@/lib/saas/finance-history";
import { momentTimeText } from "@/lib/saas/payment-text";

/** Everything that happened to a record, oldest first. Nothing when the log has no entry for it. */
export function RecordHistory({ entries, label = "History" }: { entries: FinanceHistoryEntry[] | undefined; label?: string }) {
  if (!entries || entries.length === 0) return null;
  return (
    <Disclosure label={label}>
      <ol className="grid gap-3 border-l-2 border-brand/40 pl-4 text-sm">
        {entries.map((entry, index) => (
          <li key={index}>
            <p className="font-medium">{actionText(entry.action)}</p>
            <p className="break-words text-ink-muted">
              {momentTimeText(entry.at)} · {whoText(entry)}
            </p>
            {entry.reason ? <p className="mt-1 break-words">{entry.reason}</p> : null}
          </li>
        ))}
      </ol>
    </Disclosure>
  );
}

/** The records are complete; only who did what is missing. */
export function HistoryMissing() {
  return (
    <p role="status" className="text-sm text-ink-muted">
      The names of who did what could not be loaded. Everything else on this page is complete.
    </p>
  );
}
