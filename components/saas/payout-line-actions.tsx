"use client";

import { useState } from "react";
import { ConfirmAction, outcomeOf, ReasonAction } from "@/components/saas/decide";
import { Field, inputClass } from "@/components/saas/field";
import { Modal } from "@/components/saas/modal";
import { OfflinePaymentFields, readOfflinePayment } from "@/components/saas/payments/offline-payment-fields";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import type { PayoutLine } from "@/lib/api/types";
import { recordPayoutAction, type ActionResult } from "@/lib/saas/actions";
import { formatMinor } from "@/lib/saas/money";
import { coachLabel } from "@/lib/saas/payout-text";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

const STILL_OWED = "The amount is still owed and goes into the next run for this period.";

/** Records the outcome of one payment made outside the system. */
export function PayoutLineActions({
  batchId,
  line,
  currency,
  today,
  manualOn,
  onlineOn,
}: {
  batchId: string;
  line: PayoutLine;
  currency: string;
  today: string;
  /** Payments are recorded with a method, and mistakes can be voided. */
  manualOn: boolean;
  /** Test provider only, until counsel has cleared online coach pay. */
  onlineOn: boolean;
}) {
  const canPay = line.status === "PENDING";
  const canReturn = line.status === "PAID" && line.amountMinor > 0;
  if (!canPay && !canReturn) return null;
  const amount = formatMinor(line.amountMinor, currency);
  const about = `${coachLabel(line)}, ${amount}`;
  const undo = (outcome: "mark-failed" | "mark-returned" | "void") => async (reason: string) =>
    outcomeOf(await recordPayoutAction({ batchId, lineId: line.id, outcome, reason }));
  const payOnline = async () => outcomeOf(await recordPayoutAction({ batchId, lineId: line.id, outcome: "pay-online" }));

  if (canReturn) {
    return (
      <div className="flex flex-wrap gap-2">
        <ReasonAction
          label="Payment came back"
          about={about}
          title={`Record that ${amount} came back?`}
          question="What happened?"
          submit="Save"
          most={1024}
          done="Saved. The amount is still owed to the coach."
          run={undo("mark-returned")}
        >
          {STILL_OWED}
        </ReasonAction>
        {manualOn && line.channel !== "ONLINE" ? (
          <ReasonAction
            label="Recorded by mistake"
            about={about}
            title={`Undo the payment of ${amount}?`}
            question="What happened?"
            submit="Save"
            most={1024}
            done="Undone. The amount is still owed to the coach."
            run={undo("void")}
          >
            Use this when nothing was sent. We tell the coach. {STILL_OWED}
          </ReasonAction>
        ) : null}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {line.onlineUnderWay ? null : (
        <RecordPayoutButton batchId={batchId} line={line} about={about} amount={amount} today={today} withMethod={manualOn && line.amountMinor > 0} />
      )}
      {onlineOn && line.amountMinor > 0 ? (
        <ConfirmAction
          label={line.onlineUnderWay ? "Check online payment (test)" : "Pay online (test)"}
          about={about}
          title={line.onlineUnderWay ? "Ask the test provider for the result?" : `Pay ${amount} with the test provider?`}
          confirm={line.onlineUnderWay ? "Check payment" : `Pay ${amount}`}
          quiet
          done="The test provider answered. The result is next to the coach."
          run={payOnline}
        >
          <p>
            {line.onlineUnderWay ? "Nothing is paid again." : `${coachLabel(line)} is paid once.`} This is the test provider: no real money
            moves.
          </p>
        </ConfirmAction>
      ) : null}
      {line.onlineUnderWay ? null : (
        <ReasonAction
          label="Payment failed"
          about={about}
          title={`Record that ${amount} could not be paid?`}
          question="What happened?"
          submit="Save"
          most={1024}
          done="Saved. The amount is still owed to the coach."
          run={undo("mark-failed")}
        >
          {STILL_OWED}
        </ReasonAction>
      )}
    </div>
  );
}

function RecordPayoutButton({
  batchId,
  line,
  about,
  amount,
  today,
  withMethod,
}: {
  batchId: string;
  line: PayoutLine;
  about: string;
  amount: string;
  today: string;
  withMethod: boolean;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setError(null);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = readOfflinePayment(new FormData(event.currentTarget));
    setPending(true);
    setError(null);
    const result = await recordPayoutAction({
      batchId,
      lineId: line.id,
      outcome: "mark-paid",
      externalReference: typed.reference || undefined,
      paidOn: typed.paidOn,
      ...(withMethod ? { method: typed.method, note: typed.note || undefined } : {}),
    }).catch((): ActionResult => ({ ok: false }));
    setPending(false);
    if (!result.ok) {
      setError(result.fieldErrors?.externalReference ?? result.problem?.detail ?? "Could not save this");
      return;
    }
    close();
    toast("Payment recorded. The coach can see it.");
  }

  return (
    <>
      <button type="button" aria-label={`Record payment: ${about}`} onClick={() => setOpen(true)} className={primaryButton}>
        Record payment
      </button>
      {open ? (
        <Modal eyebrow={about} title={`Record the payment of ${amount}`} onClose={close}>
          <form onSubmit={save} className="mt-3 grid gap-3 text-sm">
            <p className="leading-6 text-ink-muted">
              Do this after you have paid the coach outside this system. Saving moves no money. The coach sees that they were paid.
            </p>
            <ProblemAlert detail={error} />
            {withMethod ? (
              <OfflinePaymentFields today={today} dateLabel="Paid on" />
            ) : (
              <>
                <Field label="Payment reference" hint="The check number or transfer ID. Never enter a bank account number.">
                  {(control) => (
                    <input {...control} name="reference" required minLength={3} maxLength={120} autoComplete="off" className={inputClass} />
                  )}
                </Field>
                <Field label="Paid on">
                  {(control) => (
                    <input {...control} name="paidOn" type="date" defaultValue={today} max={today} required className={inputClass} />
                  )}
                </Field>
              </>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={close} className={outlineButton}>
                Go back
              </button>
              <button type="submit" disabled={pending} className={primaryButton}>
                {pending ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
