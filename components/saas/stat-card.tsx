import type { ReactNode } from "react";
import { PageLink } from "@/components/saas/page-link";

/** One number with its name. With `href` the whole card opens the page behind the number. */
export function StatCard({ label, value, href, note }: { label: string; value: string | number; href?: string; note?: ReactNode }) {
  const content = (
    <>
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {note ? <div className="mt-2">{note}</div> : null}
    </>
  );
  const look = "block rounded-2xl border border-line bg-white p-4";
  if (!href) return <div className={look}>{content}</div>;
  return (
    <PageLink href={href} className={`${look} hover:border-brand-deep`}>
      {content}
    </PageLink>
  );
}
