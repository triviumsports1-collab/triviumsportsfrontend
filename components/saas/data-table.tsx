import type { ReactNode } from "react";

export type Column = {
  label: string;
  /** Money and counts line up on the right. */
  right?: boolean;
  /** The heading is only read out, for columns of buttons or checkboxes. */
  hidden?: boolean;
};

/**
 * The frame every table shares: the heading stays in view, and a table wider than the screen scrolls by itself, also
 * with the keyboard. Children are the body's `<tr>` rows.
 */
export function DataTable({ label, columns, children }: { label: string; columns: Column[]; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="relative max-h-[80dvh] overflow-auto rounded-2xl border border-line bg-white"
    >
      <table className="min-w-full text-left text-sm">
        <thead className="text-ink-muted">
          <tr>
            {columns.map((column) => (
              <th
                key={column.label}
                scope="col"
                className={`sticky top-0 z-10 whitespace-nowrap border-b border-line bg-canvas px-4 py-3 font-medium ${column.right ? "text-right" : ""}`}
              >
                {column.hidden ? <span className="sr-only">{column.label}</span> : column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
