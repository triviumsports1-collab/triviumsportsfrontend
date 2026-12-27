"use server";

import { ApiProblemError } from "@/lib/api/problem";
import { readJson, actionFetch } from "@/lib/api/server";
import type { Action } from "@/lib/auth/access";
import type { ClubCoachOption, CoachOption, EntryOption, PlacementOption } from "@/lib/api/types";

/** Picker searches. The API decides what each person may see; these only pass the question on. */
export type LookupResult<T> = { ok: true; options: T[] } | { ok: false; detail: string };

async function lookup<T>(action: Action, path: string): Promise<LookupResult<T>> {
  try {
    return { ok: true, options: await readJson<T[]>(await actionFetch(action, path)) };
  } catch (error) {
    // Anything else (including the sign-in redirect readJson raises on 401) is not ours to swallow.
    if (!(error instanceof ApiProblemError)) throw error;
    return { ok: false, detail: error.problem.detail ?? "Search failed. Try again." };
  }
}

export async function searchClubCoachesAction(organizationId: string, query: string) {
  const q = query.trim();
  return lookup<ClubCoachOption>("clubCoaches.search", `/api/v1/organizations/${encodeURIComponent(organizationId)}/lookups/coaches${q ? `?q=${encodeURIComponent(q)}` : ""}`,
  );
}

export async function searchCoachesAction(query: string) {
  return lookup<CoachOption>("coaches.search", `/api/v1/lookups/coaches?q=${encodeURIComponent(query.trim())}`);
}

export async function coachPlacementsAction(coachUserId: string) {
  return lookup<PlacementOption>("coaches.search", `/api/v1/lookups/placements?coachUserId=${encodeURIComponent(coachUserId)}`);
}

export async function coachEntriesAction(coachUserId: string, placementId?: string) {
  const placement = placementId ? `&placementId=${encodeURIComponent(placementId)}` : "";
  return lookup<EntryOption>("coaches.search", `/api/v1/lookups/entries?coachUserId=${encodeURIComponent(coachUserId)}${placement}`);
}
