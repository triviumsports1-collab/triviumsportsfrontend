"use client";

import { useState } from "react";
import { Field, inputClass } from "@/components/saas/field";
import type { PaymentMethod } from "@/lib/api/types";
import { METHOD_TEXT, OFFLINE_METHODS } from "@/lib/saas/payment-text";

export type OfflinePayment = { method: PaymentMethod; reference: string; paidOn: string; note: string };

/** Method, reference, date and note of a payment made outside the system. Read them with {@link readOfflinePayment}. */
export function OfflinePaymentFields({ today, dateLabel }: { today: string; dateLabel: string }) {
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const cash = method === "CASH";
  return (
    <>
      <Field label="How was it paid?">
        {(control) => (
          <select
            {...control}
            name="method"
            required
            value={method}
            onChange={(event) => setMethod(event.currentTarget.value as PaymentMethod | "")}
            className={inputClass}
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
        )}
      </Field>
      <Field
        label={`Payment reference${cash ? " (optional)" : ""}`}
        hint="The check number or transfer ID. Never enter a bank account or card number."
      >
        {(control) => (
          <input {...control} name="reference" required={!cash} minLength={3} maxLength={120} autoComplete="off" className={inputClass} />
        )}
      </Field>
      <Field label={dateLabel}>
        {(control) => <input {...control} name="paidOn" type="date" defaultValue={today} max={today} required className={inputClass} />}
      </Field>
      <Field label="Note for finance (optional)">
        {(control) => <input {...control} name="note" maxLength={500} autoComplete="off" className={inputClass} />}
      </Field>
    </>
  );
}

export function readOfflinePayment(data: FormData): OfflinePayment {
  const text = (name: string) => String(data.get(name) ?? "").trim();
  return { method: text("method") as PaymentMethod, reference: text("reference"), paidOn: text("paidOn"), note: text("note") };
}
