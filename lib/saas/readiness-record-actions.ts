"use server";

import { revalidatePath } from "next/cache";
import { ApiProblemError } from "@/lib/api/problem";
import { readJson, actionFetch } from "@/lib/api/server";
import type { Action } from "@/lib/auth/access";
import type { ReadinessRecord } from "@/lib/api/types";

/** Result of a records action. `detail` is the API's own message, written for the person. */
export type RecordResult<T = undefined> = { ok: true; value: T } | { ok: false; detail: string };

const FAILED = "That did not go through. Try again.";
const UUID = /^[0-9a-f-]{36}$/i;
const CODE = /^[A-Z0-9_]{1,40}$/;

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

async function post<T>(action: Action, path: string, body: unknown): Promise<T> {
  return readJson<T>(await actionFetch(action, path, { method: "POST", body: JSON.stringify(body) }));
}

export type UploadTicket = { objectId: string; uploadUrl: string; expiresAt: string; evidenceToken: string };

/** A signed upload URL for an evidence file; the browser sends the file there directly. */
export async function startEvidenceUploadAction(
  coachUserId: string,
  contentType: string,
): Promise<RecordResult<UploadTicket>> {
  if (!UUID.test(coachUserId)) return { ok: false, detail: FAILED };
  try {
    return {
      ok: true,
      value: await post<UploadTicket>("placements.change", `/api/v1/coaches/${coachUserId}/readiness-records/uploads`, { contentType }),
    };
  } catch (error) {
    return fail(error);
  }
}

export async function addReadinessRecordAction(
  coachUserId: string,
  input: {
    checkCode: string;
    status: "VERIFIED" | "PENDING" | "FAILED";
    completedOn?: string;
    expiresOn?: string;
    evidenceObjectId?: string;
    evidenceContentType?: string;
    evidenceToken?: string;
    notes?: string;
  },
): Promise<RecordResult<ReadinessRecord>> {
  if (!UUID.test(coachUserId) || !CODE.test(input.checkCode)) return { ok: false, detail: FAILED };
  try {
    const record = await post<ReadinessRecord>("placements.change", `/api/v1/coaches/${coachUserId}/readiness-records`, input);
    revalidatePath(`/dashboard/ops/coaches/${coachUserId}/records`);
    revalidatePath("/dashboard/ops/talent-pool");
    return { ok: true, value: record };
  } catch (error) {
    return fail(error);
  }
}

export async function revokeReadinessRecordAction(
  coachUserId: string,
  checkCode: string,
  reason: string,
): Promise<RecordResult> {
  if (!UUID.test(coachUserId) || !CODE.test(checkCode)) return { ok: false, detail: FAILED };
  try {
    await post("placements.change", `/api/v1/coaches/${coachUserId}/readiness-records/${checkCode}/revoke`, { reason });
    revalidatePath(`/dashboard/ops/coaches/${coachUserId}/records`);
    return { ok: true, value: undefined };
  } catch (error) {
    return fail(error);
  }
}

/** A five-minute signed link to open the evidence (each view is audited). */
export async function evidenceLinkAction(recordId: string): Promise<RecordResult<string>> {
  if (!UUID.test(recordId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("placements.change", `/api/v1/readiness-records/${recordId}/evidence`);
    const link = await readJson<{ url: string; expiresAt: string }>(response);
    return { ok: true, value: link.url };
  } catch (error) {
    return fail(error);
  }
}
