"use client";

import { ConfirmAction } from "@/components/saas/decide";
import type { ReadyToInvoice } from "@/lib/api/types";
import { issueInvoiceAction } from "@/lib/saas/payment-actions";
import { formatDateRange, formatDuration } from "@/lib/saas/time-format";

/** Clubs with approved hours that nobody has invoiced yet. */
export function ReadyToInvoiceList({ rows }: { rows: ReadyToInvoice[] }) {
  if (rows.length === 0) return null;
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {rows.map((row) => {
        const hours = `${row.entries} ${row.entries === 1 ? "entry" : "entries"}, ${formatDuration(row.minutes)}`;
        const days = formatDateRange(row.firstDay, row.lastDay);
        return (
          <li key={row.organizationId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
            <span>
              <span className="font-medium">{row.organizationName}</span>
              <span className="block text-ink-muted">
                {hours} · {days}
              </span>
            </span>
            <ConfirmAction
              label="Issue invoice"
              about={row.organizationName}
              title="Issue this invoice?"
              done={`Invoice sent to ${row.organizationName}.`}
              run={async () => {
                const result = await issueInvoiceAction(row.organizationId);
                const left = result.skipped ?? 0;
                return left > 0
                  ? {
                      ...result,
                      said: `Invoice sent to ${row.organizationName}. ${left} approved ${left === 1 ? "entry was" : "entries were"} left off because no placement is linked.`,
                    }
                  : result;
              }}
            >
              <p>
                {row.organizationName} is invoiced for every approved hour that is not on an invoice yet:{" "}
                <strong className="text-ink">{hours}</strong>, {days}. The amount is worked out from the agreed rates.
              </p>
              <p>The club sees it at once. An issued invoice is never edited; mistakes are corrected with a credit.</p>
            </ConfirmAction>
          </li>
        );
      })}
    </ul>
  );
}
