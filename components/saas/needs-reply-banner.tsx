import Link from "next/link";

/** Trivium asked about hours at this club and is waiting for an answer. */
export function NeedsReplyBanner({ count, href, club }: { count: number; href: string; club?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand bg-white p-4">
      <p className="font-medium">
        {count} {count === 1 ? "entry needs" : "entries need"} your reply to Trivium{club ? ` at ${club}` : ""}
      </p>
      <Link
        href={href}
        className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
      >
        Answer now
      </Link>
    </div>
  );
}
