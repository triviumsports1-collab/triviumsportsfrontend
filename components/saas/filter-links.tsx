import Link from "next/link";

export type FilterLink = { href: string; label: string; count?: number; active: boolean };

/** Filters kept in the address, so a filtered list can be reloaded, shared and left with the back button. */
export function FilterLinks({ label, prefix, links }: { label: string; prefix?: string; links: FilterLink[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      {prefix ? (
        <span aria-hidden="true" className="min-w-12 text-sm text-ink-muted max-sm:w-full">
          {prefix}
        </span>
      ) : null}
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          scroll={false}
          aria-current={link.active ? "page" : undefined}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm ${
            link.active ? "border-brand bg-brand/20 font-semibold" : "border-line bg-white font-medium hover:border-brand"
          }`}
        >
          {link.label}
          {link.count === undefined ? null : <span className="tabular-nums text-ink-muted">{link.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
