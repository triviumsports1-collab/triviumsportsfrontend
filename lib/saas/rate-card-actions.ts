"use server";

import { revalidatePath } from "next/cache";
import { ApiProblemError } from "@/lib/api/problem";
import { readJson, actionFetch } from "@/lib/api/server";
import type { Action } from "@/lib/auth/access";
import type { RateCard, RateCardVersion, RatePreview, RateQuote, RateRequest, RateScope } from "@/lib/api/types";

/** Result of a rate card change. `detail` is the API's own message, written for the person. */
export type RateResult<T = undefined> = { ok: true; value: T } | { ok: false; detail: string };

const FAILED = "That did not go through. Try again.";
const UUID = /^[0-9a-f-]{36}$/i;

function isNextRedirect(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")
  );
}

function fail(error: unknown): { ok: false; detail: string } {
  if (isNextRedirect(error)) throw error;
  if (error instanceof ApiProblemError) {
    const fields = (error.problem.errors ?? []).map((item) => item.message).join(" ");
    return { ok: false, detail: fields || error.problem.detail || error.problem.title || FAILED };
  }
  return { ok: false, detail: FAILED };
}

function refresh() {
  revalidatePath("/dashboard/finance/rate-cards");
  revalidatePath("/dashboard/finance/approvals");
  revalidatePath("/dashboard/finance/rates");
}

async function post<T>(action: Action, path: string, body: unknown): Promise<T> {
  const response = await actionFetch(action, path, { method: "POST", body: JSON.stringify(body ?? {}) });
  return readJson<T>(response);
}

export async function createRateCardAction(input: {
  scope: RateScope;
  organizationId?: string;
  coachUserId?: string;
  name: string;
}): Promise<RateResult<RateCard>> {
  try {
    const card = await post<RateCard>("rates.manage", "/api/v1/rate-cards", input);
    refresh();
    return { ok: true, value: card };
  } catch (error) {
    return fail(error);
  }
}

export type ProposedRates = {
  effectiveFrom: string;
  billMinorPerHour?: number;
  payMinorPerHour?: number;
  reason: string;
};

/** What a change would do; nothing is saved. */
export async function previewRateVersionAction(cardId: string, input: ProposedRates): Promise<RateResult<RatePreview>> {
  if (!UUID.test(cardId)) return { ok: false, detail: FAILED };
  try {
    return { ok: true, value: await post<RatePreview>("rates.manage", `/api/v1/rate-cards/${cardId}/preview`, input) };
  } catch (error) {
    return fail(error);
  }
}

/** Sends new rates to a second Finance person for approval. */
export async function proposeRateVersionAction(
  cardId: string,
  input: ProposedRates,
): Promise<RateResult<RateCardVersion>> {
  if (!UUID.test(cardId)) return { ok: false, detail: FAILED };
  try {
    const version = await post<RateCardVersion>("rates.manage", `/api/v1/rate-cards/${cardId}/versions`, input);
    refresh();
    return { ok: true, value: version };
  } catch (error) {
    return fail(error);
  }
}

export async function decideRateVersionAction(
  versionId: string,
  decision: "approve" | "reject" | "withdraw",
  note?: string,
): Promise<RateResult> {
  if (!UUID.test(versionId)) return { ok: false, detail: FAILED };
  try {
    await post("rates.manage", `/api/v1/rate-cards/versions/${versionId}/${decision}`, decision === "withdraw" ? {} : { note });
    refresh();
    return { ok: true, value: undefined };
  } catch (error) {
    return fail(error);
  }
}

export async function decideRateRequestAction(
  requestId: string,
  decision: "approve" | "reject",
  note?: string,
): Promise<RateResult<RateRequest>> {
  if (!UUID.test(requestId)) return { ok: false, detail: FAILED };
  try {
    const request = await post<RateRequest>("rates.manage", `/api/v1/placements/rate-requests/${requestId}/${decision}`, { note });
    refresh();
    revalidatePath("/dashboard/ops");
    return { ok: true, value: request };
  } catch (error) {
    return fail(error);
  }
}

/** The card rates for a placement form. Null when they cannot be read (the form then says so). */
export async function rateQuoteAction(
  organizationId: string,
  coachUserId: string,
  startsOn?: string,
): Promise<RateQuote | null> {
  if (!UUID.test(organizationId) || !UUID.test(coachUserId)) return null;
  const query = new URLSearchParams({ organizationId, coachUserId });
  if (startsOn && /^\d{4}-\d{2}-\d{2}$/.test(startsOn)) query.set("startsOn", startsOn);
  try {
    const response = await actionFetch("rates.quote", `/api/v1/placements/rate-quote?${query}`);
    if (!response.ok) return null;
    return await readJson<RateQuote>(response);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return null;
  }
}
