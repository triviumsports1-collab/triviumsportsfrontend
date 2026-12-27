"use client";

import { useId, type ReactNode } from "react";
import type { ActionResult } from "@/lib/saas/actions";

export const inputClass =
  "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink aria-invalid:border-red-600 disabled:bg-canvas";
export const areaClass = `${inputClass} min-h-20 py-2`;

type Control = { id: string; "aria-describedby"?: string; "aria-invalid"?: true };

/** A label with its input, a hint, and the error for exactly this input, all announced together. */
export function Field({
  label,
  hint,
  error,
  wide = false,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  wide?: boolean;
  children: (control: Control) => ReactNode;
}) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ");
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({ id, "aria-describedby": describedBy || undefined, "aria-invalid": error ? true : undefined })}
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export type FormProblem = { detail: string | null; fields: Record<string, string> };
export const NO_PROBLEM: FormProblem = { detail: null, fields: {} };

/**
 * Sorts a refused save into errors next to the inputs named in `shown` and the rest for the top of the form. The API
 * names one field in `field`, or several in `errors`.
 */
export function formProblem(result: ActionResult, shown: readonly string[], otherwise: string): FormProblem {
  const fields: Record<string, string> = {};
  const rest: string[] = [];
  for (const [name, message] of Object.entries(result.fieldErrors ?? {})) {
    if (shown.includes(name)) fields[name] = message;
    else rest.push(message);
  }
  const detail = result.problem?.detail;
  const named = result.problem?.field;
  if (named && detail && shown.includes(named)) {
    fields[named] = detail;
  } else if (detail || rest.length === 0) {
    rest.unshift(detail ?? otherwise);
  }
  return { detail: rest.length > 0 ? rest.join(" ") : null, fields };
}

/** After the errors are on the page: move to the first input that has one. */
export function focusFirstError(form: HTMLFormElement) {
  requestAnimationFrame(() => form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
}
