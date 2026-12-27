"use server";

import { revalidatePath } from "next/cache";
import { ApiProblemError } from "@/lib/api/problem";
import { readJson, actionFetch } from "@/lib/api/server";
import type {
  BulkPlacementResult,
  GateOverride,
  PlacementImpact,
  PlacementTerms,
  ReadinessReport,
  ShiftHandling,
  VenueOption,
} from "@/lib/api/types";

/** Result of a placement change. `detail` is the API's own message, written for the person. */
export type PlacementResult = { ok: boolean; detail?: string; createdId?: string };

const FAILED = "That did not go through. Try again.";

function isNextRedirect(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")
  );
}

function fail(error: unknown): PlacementResult {
  if (isNextRedirect(error)) throw error;
  if (error instanceof ApiProblemError) {
    return { ok: false, detail: error.problem.detail ?? error.problem.title ?? FAILED };
  }
  return { ok: false, detail: FAILED };
}

const UUID = /^[0-9a-f-]{36}$/i;

function refresh(placementId: string) {
  revalidatePath("/dashboard/ops/placements");
  revalidatePath(`/dashboard/ops/placements/${placementId}`);
}

export type ShiftChoice = { shiftHandling?: ShiftHandling; reassignToCoachUserId?: string };

function shiftFields(choice: ShiftChoice) {
  return {
    shiftHandling: choice.shiftHandling ?? null,
    reassignToCoachUserId:
      choice.shiftHandling === "REASSIGN" && choice.reassignToCoachUserId && UUID.test(choice.reassignToCoachUserId)
        ? choice.reassignToCoachUserId
        : null,
  };
}

/** What the change would touch, for the confirm step. */
export async function placementImpactAction(
  placementId: string,
  action: "PAUSE" | "END" | "TRANSFER",
  on: string,
  until?: string,
): Promise<{ ok: true; impact: PlacementImpact } | { ok: false; detail: string }> {
  if (!UUID.test(placementId)) return { ok: false, detail: FAILED };
  const query = new URLSearchParams({ action, on });
  if (until) query.set("until", until);
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/${placementId}/impact?${query.toString()}`);
    return { ok: true, impact: await readJson<PlacementImpact>(response) };
  } catch (error) {
    const result = fail(error);
    return { ok: false, detail: result.detail ?? FAILED };
  }
}

export async function pausePlacementAction(
  placementId: string,
  input: { startsOn: string; endsOn?: string; reason: string } & ShiftChoice,
): Promise<PlacementResult> {
  if (!UUID.test(placementId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/${placementId}/pause`, {
      method: "POST",
      body: JSON.stringify({
        startsOn: input.startsOn,
        endsOn: input.endsOn || null,
        reason: input.reason,
        ...shiftFields(input),
      }),
    });
    await readJson(response);
    refresh(placementId);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function resumePlacementAction(
  placementId: string,
  input: { effectiveOn: string; reason: string },
): Promise<PlacementResult> {
  if (!UUID.test(placementId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/${placementId}/resume`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    await readJson(response);
    refresh(placementId);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function endPlacementWithShiftsAction(
  placementId: string,
  input: { endsOn: string; reason: string } & ShiftChoice,
): Promise<PlacementResult> {
  if (!UUID.test(placementId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/${placementId}/end`, {
      method: "POST",
      body: JSON.stringify({ endsOn: input.endsOn, reason: input.reason, ...shiftFields(input) }),
    });
    await readJson(response);
    refresh(placementId);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** `rowVersion` is the version shown on screen: a change by someone else in between is refused. */
export async function editPlacementAction(
  placementId: string,
  rowVersion: number,
  input: { roleCode?: string; notes?: string; endsOn?: string; clearEndsOn?: boolean; reason: string },
): Promise<PlacementResult> {
  if (!UUID.test(placementId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/${placementId}`, {
      method: "PATCH",
      headers: { "If-Match": `"${rowVersion}"` },
      body: JSON.stringify({
        roleCode: input.roleCode ?? null,
        notes: input.notes ?? null,
        endsOn: input.endsOn || null,
        clearEndsOn: input.clearEndsOn === true,
        reason: input.reason,
      }),
    });
    await readJson(response);
    refresh(placementId);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Ends this placement the day before `effectiveOn` and starts the new one that day. `idempotencyKey` is made once
 * per dialog, so a double click or a retry cannot move the coach twice.
 */
export async function transferPlacementAction(
  placementId: string,
  idempotencyKey: string,
  input: {
    toOrganizationId: string;
    effectiveOn: string;
    endsOn?: string;
    roleCode?: string;
    reason: string;
    carryOverEntries: boolean;
    override?: GateOverride;
  } & ShiftChoice,
): Promise<PlacementResult> {
  if (!UUID.test(placementId) || !UUID.test(input.toOrganizationId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/${placementId}/transfer`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({
        toOrganizationId: input.toOrganizationId,
        effectiveOn: input.effectiveOn,
        endsOn: input.endsOn || null,
        roleCode: input.roleCode || null,
        reason: input.reason,
        carryOverEntries: input.carryOverEntries,
        override: input.override ?? null,
        ...shiftFields(input),
      }),
    });
    const moved = await readJson<{ created: { id: string } }>(response);
    refresh(placementId);
    return { ok: true, createdId: moved.created.id };
  } catch (error) {
    return fail(error);
  }
}

// ------------------------------------------------------------------ Phase 2: pickers, defaults, bulk

/** Active venues of a club, for the placement forms. */
export async function clubVenuesAction(organizationId: string): Promise<VenueOption[]> {
  if (!UUID.test(organizationId)) return [];
  try {
    const response = await actionFetch("placements.change", `/api/v1/lookups/organizations/${organizationId}/locations`);
    return await readJson<VenueOption[]>(response);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return [];
  }
}

export async function setPlacementDefaultAction(invitationId: string, terms: PlacementTerms): Promise<PlacementResult> {
  if (!UUID.test(invitationId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/invitation-defaults/${invitationId}`, {
      method: "PUT",
      body: JSON.stringify(terms),
    });
    await readJson(response);
    revalidatePath("/dashboard/ops/invitations");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function clearPlacementDefaultAction(invitationId: string): Promise<PlacementResult> {
  if (!UUID.test(invitationId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/invitation-defaults/${invitationId}`, { method: "DELETE" });
    if (!response.ok) await readJson(response);
    revalidatePath("/dashboard/ops/invitations");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Places several coaches on the same terms. `dryRun` checks every coach and saves nothing. A real run needs the key
 * made once per form, so a retry returns the first run's results instead of placing anyone twice.
 */
export async function bulkPlacementAction(
  input: PlacementTerms & { coachUserIds: string[]; dryRun: boolean; override?: GateOverride },
  idempotencyKey: string,
): Promise<{ ok: true; result: BulkPlacementResult } | { ok: false; detail: string }> {
  if (!UUID.test(input.organizationId) || input.coachUserIds.some((id) => !UUID.test(id))) {
    return { ok: false, detail: FAILED };
  }
  try {
    const response = await actionFetch("placements.change", "/api/v1/placements/bulk", {
      method: "POST",
      headers: input.dryRun ? {} : { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
    });
    const result = await readJson<BulkPlacementResult>(response);
    if (!input.dryRun) {
      revalidatePath("/dashboard/ops/talent-pool");
      revalidatePath("/dashboard/ops/placements");
    }
    return { ok: true, result };
  } catch (error) {
    const failed = fail(error);
    return { ok: false, detail: failed.detail ?? FAILED };
  }
}

// ------------------------------------------------------------------ Phase 3: readiness and Needs review

/** The readiness checks placing this coach would meet. Null when they cannot be read (workflow off, no access). */
export async function validatePlacementAction(
  coachUserId: string,
  organizationId?: string,
  startsOn?: string,
): Promise<ReadinessReport | null> {
  if (!UUID.test(coachUserId) || (organizationId && !UUID.test(organizationId))) return null;
  try {
    const response = await actionFetch("placements.change", "/api/v1/placements/validate", {
      method: "POST",
      body: JSON.stringify({ coachUserId, organizationId: organizationId || null, startsOn: startsOn || null }),
    });
    return await readJson<ReadinessReport>(response);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return null;
  }
}

function refreshReview() {
  revalidatePath("/dashboard/ops/placements/review");
  revalidatePath("/dashboard/ops/placements");
  revalidatePath("/dashboard/ops/talent-pool");
}

export async function approvePlacementRequestAction(requestId: string, override?: GateOverride): Promise<PlacementResult> {
  if (!UUID.test(requestId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/requests/${requestId}/approve`, {
      method: "POST",
      body: JSON.stringify({ override: override ?? null }),
    });
    const placement = await readJson<{ id: string }>(response);
    refreshReview();
    return { ok: true, createdId: placement.id };
  } catch (error) {
    return fail(error);
  }
}

export async function cancelPlacementRequestAction(requestId: string, reason: string): Promise<PlacementResult> {
  if (!UUID.test(requestId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/requests/${requestId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
    if (!response.ok) await readJson(response);
    refreshReview();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function overrideReadinessFlagAction(flagId: string, reason: string): Promise<PlacementResult> {
  if (!UUID.test(flagId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/readiness-flags/${flagId}/override`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
    if (!response.ok) await readJson(response);
    refreshReview();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
