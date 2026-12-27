import Link from "next/link";
import type { Slice } from "@/lib/saas/paging";
import { outlineButton } from "@/lib/ui-classes";

/** "26–50 of 61" with Previous and Next. Nothing for a list that fits on one page. */
export function Pager({ slice, label, href }: { slice: Slice<unknown>; label: string; href: (page: number) => string }) {
  if (slice.pages < 2) return null;
  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="tabular-nums text-ink-muted">
        {slice.from}–{slice.to} of {slice.total}
      </p>
      <div className="flex gap-2">
        {slice.page > 1 ? (
          <Link href={href(slice.page - 1)} scroll={false} className={outlineButton}>
            Previous
          </Link>
        ) : null}
        {slice.page < slice.pages ? (
          <Link href={href(slice.page + 1)} scroll={false} className={outlineButton}>
            Next
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
