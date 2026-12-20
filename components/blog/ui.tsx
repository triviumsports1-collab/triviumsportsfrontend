import type { ReactNode } from "react";
import { STATUS_LABEL } from "@/lib/blog/format";
import type { PostStatus } from "@/lib/blog/types";

export const inputClass =
  "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink disabled:bg-canvas disabled:text-ink-muted";
export const areaClass =
  "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-ink disabled:bg-canvas disabled:text-ink-muted";
export const labelClass = "block text-sm font-medium text-ink";
export const primaryButton =
  "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-brand px-4 text-sm font-semibold text-ink disabled:opacity-60";
export const outlineButton =
  "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full border border-line bg-white px-4 text-sm font-medium text-ink hover:border-brand disabled:opacity-60";
export const squareButton =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-base text-ink hover:border-brand disabled:opacity-40 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:border-line";
export const cardClass = "rounded-2xl border border-line bg-white";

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
      {children}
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

const STATUS_TONE: Record<PostStatus, string> = {
  DRAFT: "border-line bg-canvas text-ink",
  SCHEDULED: "border-amber-300 bg-amber-50 text-amber-900",
  PUBLISHED: "border-brand bg-brand/15 text-ink",
  ARCHIVED: "border-line bg-white text-ink-muted",
};

export function StatusPill({ status }: { status: PostStatus }) {
  return <Pill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>;
}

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
