"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/saas/confirm-dialog";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import { generateInvoiceAction } from "@/lib/saas/actions";
import { primaryButton } from "@/lib/ui-classes";

export function GenerateInvoiceButton({ organizationId }: { organizationId: string }) {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function run() {
    const result = await generateInvoiceAction(organizationId);
    if (!result.ok) return <ProblemAlert detail={result.problem?.detail ?? "Could not create the invoice"} />;
    setAsking(false);
    toast("Invoice created.");
    setNotice(
      result.skipped
        ? `${result.skipped} approved ${result.skipped === 1 ? "entry was" : "entries were"} left off because no placement is linked. Trivium will follow up.`
        : null,
    );
    return null;
  }

  return (
    <div className="grid justify-items-start gap-2">
      <button type="button" className={primaryButton} onClick={() => setAsking(true)}>
        Invoice approved hours
      </button>
      {notice ? (
        <p role="status" className="max-w-sm text-sm text-ink-muted">
          {notice}
        </p>
      ) : null}
      {asking ? (
        <ConfirmDialog eyebrow="Invoices" title="Invoice approved hours?" confirm="Create invoice" run={run} onClose={() => setAsking(false)}>
          <p>This makes one invoice for every approved entry that is not invoiced yet. Invoiced hours are locked.</p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
