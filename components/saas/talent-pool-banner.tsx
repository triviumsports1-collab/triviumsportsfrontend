import Link from "next/link";
import { readJson, springFetch } from "@/lib/api/server";
import type { Me, PageResponse, TalentPoolEntry } from "@/lib/api/types";
import { PLACEMENT_ROLES } from "@/lib/auth/roles";

/** "N coaches are waiting for a club", for Trivium placement staff. Nothing when none are, or the workflow is off. */
export async function TalentPoolBanner({ me }: { me: Me }) {
  if (me.features?.placementWorkflow !== true || !PLACEMENT_ROLES.includes(me.role)) {
    return null;
  }
  const response = await springFetch("/api/v1/placements/talent-pool?size=1");
  if (!response.ok) {
    return null;
  }
  const pool = await readJson<PageResponse<TalentPoolEntry>>(response);
  if (pool.totalElements === 0) {
    return null;
  }
  const longest = pool.content[0]?.daysWaiting ?? 0;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand/40 bg-brand/10 px-4 py-3">
      <p className="text-sm text-ink">
        <span className="font-semibold">
          {pool.totalElements === 1 ? "1 coach is" : `${pool.totalElements} coaches are`} waiting for a club.
        </span>{" "}
        {longest > 0 ? `The longest has waited ${longest} day${longest === 1 ? "" : "s"}.` : null}
      </p>
      <Link
        href="/dashboard/ops/talent-pool"
        className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
      >
        Open Talent Pool
      </Link>
    </div>
  );
}
