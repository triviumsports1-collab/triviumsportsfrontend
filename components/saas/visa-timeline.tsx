import { StatusBadge } from "@/components/saas/status-badge";
import type { VisaSnapshot } from "@/lib/api/types";
import { expiryBadge, expiryDates } from "@/lib/saas/coach-hours";
import { formatDate } from "@/lib/saas/time-format";

type Dates = Pick<VisaSnapshot, "statusExpiresOn" | "eadExpiresOn" | "passportExpiresOn">;

/** The dates that run out, and how soon. Clubs never see the passport, so for them it is left out. */
export function VisaTimeline({ snapshot, forClub = false }: { snapshot: Dates | null; forClub?: boolean }) {
  const dates = expiryDates(snapshot, new Date().toISOString().slice(0, 10)).filter((item) => !forClub || item.key !== "passport");
  return (
    <section aria-label="Expiry dates">
      <dl className="grid gap-4 sm:grid-cols-3">
        {dates.map((item) => (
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
