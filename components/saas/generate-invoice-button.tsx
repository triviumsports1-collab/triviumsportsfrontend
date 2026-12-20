"use client";

import { generateInvoiceAction } from "@/lib/saas/actions";
import { useState } from "react";

export function GenerateInvoiceButton({ organizationId }: { organizationId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  return (
    <div>
      {error ? <p className="mb-2 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mb-2 text-sm text-ink-muted">{notice}</p> : null}
      <button
        type="button"
        className="min-h-12 rounded-full bg-brand px-6 font-semibold text-ink"
        onClick={async () => {
          setError(null);
          setNotice(null);
          const result = await generateInvoiceAction(organizationId);
          if (!result.ok) {
            setError(result.problem?.detail ?? "Could not create invoice");
            return;
          }
          if (result.skipped) {
            setNotice(
              `${result.skipped} approved ${result.skipped === 1 ? "entry was" : "entries were"} left off because no placement is linked. Trivium will follow up.`,
            );
          }
        }}
      >
        Invoice approved hours
      </button>
    </div>
  );
}
