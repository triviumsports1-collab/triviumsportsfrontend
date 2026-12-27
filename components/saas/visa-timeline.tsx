import { StatusBadge } from "@/components/saas/status-badge";
import type { VisaSnapshot } from "@/lib/api/types";
import { expiryBadge, expiryDates } from "@/lib/saas/coach-hours";
import { formatDate } from "@/lib/saas/time-format";

/** The three dates that run out, and how soon. */
export function VisaTimeline({ snapshot }: { snapshot: VisaSnapshot | null }) {
  return (
    <section aria-label="Expiry dates">
      <dl className="grid gap-4 sm:grid-cols-3">
        {expiryDates(snapshot, new Date().toISOString().slice(0, 10)).map((item) => (
          <div key={item.key} className="rounded-2xl border border-line bg-white p-4">
            <dt className="text-sm text-ink-muted">{item.label}</dt>
            <dd className="mt-1 grid justify-items-start gap-2">
              <span className="text-lg font-semibold">{item.date ? formatDate(item.date) : "—"}</span>
              <StatusBadge {...expiryBadge(item.days)} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
