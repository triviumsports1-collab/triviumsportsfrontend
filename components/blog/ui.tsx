import { cloneElement, isValidElement, type ReactNode } from "react";

export { areaClass, inputClass, outlineButton, primaryButton } from "@/lib/ui-classes";

export const labelClass = "block text-sm font-medium text-ink";
export const squareButton =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-base text-ink hover:border-brand disabled:opacity-40 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:border-line";
export const cardClass = "rounded-2xl border border-line bg-white";

/** Marks a plain input that was refused, and has its message read out with it. */
function refused(control: ReactNode, note: string): ReactNode {
  return isValidElement(control) && typeof control.type === "string"
    ? cloneElement(control as React.ReactElement<React.AriaAttributes>, { "aria-invalid": true, "aria-describedby": note })
    : control;
}

/** A label, its control, and the hint or error that belongs to it. `id` is the control's id. */
export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {error ? refused(children, `${id}-note`) : children}
      {error ? (
        <p id={`${id}-note`} className="mt-1 text-sm text-red-800">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-note`} className="mt-1 text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A short remark next to a name. A status uses StatusBadge. */
export function Pill({ tone = "border-line bg-canvas text-ink", children }: { tone?: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${tone}`}>
      {children}
    </span>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn"; children: ReactNode }) {
  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm text-ink ${tone === "warn" ? "border-amber-300 bg-amber-50" : "border-line bg-white"}`}
    >
      {children}
    </div>
  );
}
