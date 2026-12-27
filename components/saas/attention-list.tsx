import { PageLink } from "@/components/saas/page-link";
import { StatusBadge } from "@/components/saas/status-badge";
import type { Badge } from "@/lib/saas/status";
import { primaryButton } from "@/lib/ui-classes";

export type AttentionItem = { key: string; title: string; detail?: string; badge?: Badge; href: string; action: string };

/** What the person should do next, most urgent first. `unsure` when something could not be loaded. */
export function AttentionList({ items, unsure = false }: { items: AttentionItem[]; unsure?: boolean }) {
  return (
    <section aria-labelledby="attention" className="grid gap-3">
      <h2 id="attention" className="text-lg font-semibold">
        Needs your attention
      </h2>
      {items.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink-muted">
          {unsure ? "Nothing found, but part of this page could not be loaded." : "Nothing right now. You are up to date."}
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {items.map((item) => (
            <li key={item.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {item.title}
                  {item.badge ? <StatusBadge {...item.badge} /> : null}
                </p>
                {item.detail ? <p className="mt-0.5 text-sm text-ink-muted">{item.detail}</p> : null}
              </div>
              <PageLink href={item.href} className={primaryButton}>
                {item.action}
              </PageLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
