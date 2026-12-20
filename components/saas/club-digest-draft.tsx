"use client";

import { useState } from "react";
import { AiDraftPanel } from "@/components/saas/ai-draft-panel";

/** Draft a weekly summary for one of the clubs in the queue. */
export function ClubDigestDraft({ clubs }: { clubs: { id: string; name: string }[] }) {
  const [clubId, setClubId] = useState(clubs[0]?.id ?? "");
  if (clubs.length === 0) return null;
  return (
    <section aria-labelledby="digest-heading" className="grid gap-3 rounded-2xl border border-line bg-white p-4">
      <h2 id="digest-heading" className="text-lg font-semibold">
        Weekly club summary
      </h2>
      <label className="text-sm font-medium">
        Club
        <select
          value={clubId}
          onChange={(event) => setClubId(event.target.value)}
          className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3"
        >
          {clubs.map((club) => (
            <option key={club.id} value={club.id}>
              {club.name}
            </option>
          ))}
        </select>
      </label>
      <AiDraftPanel key={clubId} target={{ organizationId: clubId }} label="Draft a summary" />
    </section>
  );
}
