"use client";

import { useState } from "react";
import type { ReadyToInvoice } from "@/lib/api/types";
import { issueInvoiceAction } from "@/lib/saas/payment-actions";
import { dayText } from "@/lib/saas/payment-text";
import { formatDuration } from "@/lib/saas/time-format";

/** Clubs with approved hours that nobody has invoiced yet. */
export function ReadyToInvoiceList({ rows }: { rows: ReadyToInvoice[] }) {
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function issue(row: ReadyToInvoice) {
    setPending(row.organizationId);
    setMessage(null);
    const result = await issueInvoiceAction(row.organizationId);
    setPending(null);
    const left = result.skipped ?? 0;
    setMessage(
      result.ok
        ? {
            ok: true,
            text: `Invoice sent to ${row.organizationName}.${
              left > 0 ? ` ${left} approved ${left === 1 ? "entry was" : "entries were"} left off because no placement is linked.` : ""
            }`,
          }
        : { ok: false, text: result.detail ?? "Could not create the invoice" },
    );
  }

  return (
    <>
      {message ? (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "" : "text-red-700"}`}>
          {message.text}
        </p>
      ) : null}
      {rows.length > 0 ? (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {rows.map((row) => (
            <li key={row.organizationId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <span>
                <span className="font-medium">{row.organizationName}</span>
                <span className="text-ink-muted">
                  {" · "}
                  {row.entries} {row.entries === 1 ? "entry" : "entries"} · {formatDuration(row.minutes)} ·{" "}
                  {dayText(row.firstDay)} – {dayText(row.lastDay)}
                </span>
              </span>
              <button
                type="button"
                disabled={pending !== null}
                onClick={() => issue(row)}
                aria-label={`Issue invoice: ${row.organizationName}`}
                className="min-h-11 rounded-full bg-brand px-4 font-semibold text-ink disabled:opacity-60"
              >
                {pending === row.organizationId ? "Creating…" : "Issue invoice"}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
