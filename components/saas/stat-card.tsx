import Link from "next/link";

/** One number with its name. With `href` the whole card opens the page behind the number. */
export function StatCard({ label, value, href }: { label: string; value: string | number; href?: string }) {
  const content = (
    <>
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </>
  );
  const look = "block rounded-2xl border border-line bg-white p-4";
  if (!href) return <div className={look}>{content}</div>;
  return (
    <Link href={href} className={`${look} hover:border-brand-deep`}>
      {content}
    </Link>
  );
}
