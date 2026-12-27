import type { ReactNode } from "react";

/** A form or section folded behind a button, for things people do now and then. */
export function Disclosure({ label, open = false, children }: { label: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group open:w-full">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium hover:border-brand">
        <span aria-hidden="true" className="transition-transform group-open:rotate-90 motion-reduce:transition-none">
          ›
        </span>
        {label}
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}
