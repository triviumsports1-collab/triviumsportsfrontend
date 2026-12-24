"use client";

import { useId, useState } from "react";
import type { PaymentMethod } from "@/lib/api/types";
import { METHOD_TEXT, OFFLINE_METHODS } from "@/lib/saas/payment-text";

const FIELD = "min-h-11 w-full rounded-xl border border-line px-3";

export type OfflinePayment = { method: PaymentMethod; reference: string; paidOn: string; note: string };

/** Method, reference, date and note of a payment made outside the system. Read them with {@link readOfflinePayment}. */
export function OfflinePaymentFields({ today, dateLabel }: { today: string; dateLabel: string }) {
  const id = useId();
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const cash = method === "CASH";
  return (
    <>
      <div className="grid content-start gap-1">
        <label htmlFor={`${id}-method`} className="font-medium">
          How was it paid?
        </label>
        <select
          id={`${id}-method`}
          name="method"
          required
          value={method}
          onChange={(event) => setMethod(event.currentTarget.value as PaymentMethod | "")}
          className={`${FIELD} bg-white`}
        >
          <option value="" disabled>
            Choose
          </option>
          {OFFLINE_METHODS.map((value) => (
            <option key={value} value={value}>
              {METHOD_TEXT[value]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid content-start gap-1">
        <label htmlFor={`${id}-reference`} className="font-medium">
          Payment reference{cash ? " (optional)" : ""}
        </label>
        <input
          id={`${id}-reference`}
          name="reference"
          required={!cash}
          minLength={3}
          maxLength={120}
          autoComplete="off"
          aria-describedby={`${id}-reference-help`}
          className={FIELD}
        />
        <p id={`${id}-reference-help`} className="text-xs text-ink-muted">
          The check number or transfer ID. Never enter a bank account or card number.
        </p>
      </div>
      <div className="grid content-start gap-1">
        <label htmlFor={`${id}-date`} className="font-medium">
          {dateLabel}
        </label>
        <input id={`${id}-date`} name="paidOn" type="date" defaultValue={today} max={today} required className={FIELD} />
      </div>
      <div className="grid content-start gap-1">
        <label htmlFor={`${id}-note`} className="font-medium">
          Note for finance (optional)
        </label>
        <input id={`${id}-note`} name="note" maxLength={500} autoComplete="off" className={FIELD} />
      </div>
    </>
  );
}

export function readOfflinePayment(data: FormData): OfflinePayment {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  return { method: text("method") as PaymentMethod, reference: text("reference"), paidOn: text("paidOn"), note: text("note") };
}
