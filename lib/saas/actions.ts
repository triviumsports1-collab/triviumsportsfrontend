"use server";

import { revalidatePath, updateTag } from "next/cache";
import { headers } from "next/headers";
import { ApiProblemError, fieldErrorMap, parseProblem, type ProblemJson } from "@/lib/api/problem";
import { actionFetch, readJson } from "@/lib/api/server";
import { clearSession, writeSession } from "@/lib/auth/session";
import { formTag } from "@/lib/forms/published";
import type {
  AiDraft,
  AuthSessionBody,
  BulkApproveResult,
  ClockSession,
  InvoiceDeliveryStatus,
  MfaSetup,
  PaymentMethod,
  QrRotateResult,
  QueryCategory,
  Timesheet,
  VenueScreenLink,
  VerificationCheckResult,
  JsonSchema,
} from "@/lib/api/types";

export type ActionResult = {
  ok: boolean;
  problem?: ProblemJson;
  fieldErrors?: Record<string, string>;
  id?: string;
  slug?: string;
};

function isNextRedirect(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    String((error as { digest: string }).digest).startsWith("NEXT_REDIRECT")
  );
}

function fail(error: unknown): ActionResult {
  if (isNextRedirect(error)) {
    throw error;
  }
  if (error instanceof ApiProblemError) {
    const detail =
      error.problem.detail ?? error.problem.title ?? `Request failed (${error.status}).`;
    return {
      ok: false,
      problem: { ...error.problem, detail },
      fieldErrors: fieldErrorMap(error.problem),
    };
  }
  if (error instanceof Error && error.message && error.message !== "Request failed") {
    return { ok: false, problem: { detail: error.message } };
  }
  return { ok: false, problem: { detail: "Could not complete this action. Try again." } };
}

function revalidateHours() {
  revalidatePath("/dashboard/coach");
  revalidatePath("/dashboard/coach/timesheets");
  revalidatePath("/dashboard/club");
  revalidatePath("/dashboard/club/timesheets");
}

/**
 * Two shapes: dates + minutes (before timed entries), or venue + local start/end times
 * (`features.timeTimedEntries`). Local times are wall-clock times at the venue, e.g. "2026-10-05T09:00".
 */
export async function createTimesheetAction(input: {
  organizationId: string;
  placementId?: string;
  periodStart?: string;
  periodEnd?: string;
  minutesWorked?: number;
  notes?: string;
  locationId?: string;
  startedAtLocal?: string;
  startOffset?: string;
  endedAtLocal?: string;
  endOffset?: string;
  breakMinutes?: number;
  clientEventId?: string;
}): Promise<ActionResult> {
  try {
    const response = await actionFetch("hours.log", "/api/v1/me/timesheets", {
      method: "POST",
      body: JSON.stringify(input),
    });
    await readJson(response);
    revalidateHours();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function submitTimesheetAction(timesheetId: string): Promise<ActionResult> {
  try {
    const response = await actionFetch("hours.log", `/api/v1/me/timesheets/${timesheetId}/submit`, { method: "POST" });
    await readJson(response);
    revalidateHours();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** Left-out fields stay as they are. Local times are wall-clock times at the venue. */
export type ResolveQueryInput = {
  reply: string;
  version?: number;
  startedAtLocal?: string;
  startOffset?: string;
  endedAtLocal?: string;
  endOffset?: string;
  breakMinutes?: number;
  periodStart?: string;
  periodEnd?: string;
  minutesWorked?: number;
  notes?: string;
};

/** Answers the club's question, corrects the entry and resubmits it, in one step. */
export async function resolveQueryAction(timesheetId: string, input: ResolveQueryInput): Promise<ActionResult> {
  try {
    const response = await actionFetch("hours.log", `/api/v1/me/timesheets/${timesheetId}/resolve`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    await readJson(response);
    revalidateHours();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function approveTimesheetAction(
  timesheetId: string,
  version?: number,
  acknowledgeFlags?: boolean,
): Promise<ActionResult> {
  try {
    const response = await actionFetch("hours.review", `/api/v1/timesheets/${timesheetId}/approve`, {
      method: "POST",
      body: JSON.stringify({ version, acknowledgeFlags: acknowledgeFlags === true }),
    });
    await readJson(response);
    revalidateHours();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function rejectTimesheetAction(
  timesheetId: string,
  reason: string,
  version?: number,
  category?: QueryCategory,
): Promise<ActionResult> {
  try {
    const response = await actionFetch("hours.review", `/api/v1/timesheets/${timesheetId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason, version, category }),
    });
    await readJson(response);
    revalidateHours();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** The club answers Trivium's question and sends the entry back to Trivium. The hours do not change. */
export async function clubReplyAction(timesheetId: string, reply: string, version?: number): Promise<ActionResult> {
  try {
    const response = await actionFetch("hours.reply", `/api/v1/timesheets/${timesheetId}/reply`, {
      method: "POST",
      body: JSON.stringify({ reply, version }),
    });
    await readJson(response);
    revalidateHours();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** The club asks the coach before answering Trivium. */
export async function clubAskCoachAction(
  timesheetId: string,
  reason: string,
  version?: number,
  category?: QueryCategory,
): Promise<ActionResult> {
  try {
    const response = await actionFetch("hours.reply", `/api/v1/timesheets/${timesheetId}/ask-coach`, {
      method: "POST",
      body: JSON.stringify({ reason, version, category }),
    });
    await readJson(response);
    revalidateHours();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function assignShiftAction(input: {
  organizationId: string;
  coachUserId: string;
  placementId?: string;
  locationId?: string;
  startsAt: string;
  endsAt: string;
  location?: string;
  activityType?: string;
}): Promise<ActionResult> {
  try {
    const { organizationId, ...body } = input;
    const response = await actionFetch("shifts.assign", `/api/v1/organizations/${organizationId}/shifts`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await readJson(response);
    revalidatePath("/dashboard/club", "layout");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function saveVisaAction(input: Record<string, unknown>): Promise<ActionResult> {
  try {
    const response = await actionFetch("authorization.edit", "/api/v1/me/visa-snapshot", {
      method: "PUT",
      body: JSON.stringify(input),
    });
    await readJson(response);
    revalidatePath("/dashboard/coach/compliance");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function generateInvoiceAction(
  organizationId: string,
): Promise<ActionResult & { skipped?: number }> {
  try {
    const response = await actionFetch("invoices.create", `/api/v1/organizations/${organizationId}/invoices/from-approved-hours`, {
      method: "POST",
    });
    const invoice = await readJson<{ skippedTimesheetIds?: string[] }>(response);
    revalidatePath("/dashboard/club");
    revalidatePath("/dashboard/club/invoices");
    return { ok: true, skipped: invoice.skippedTimesheetIds?.length ?? 0 };
  } catch (error) {
    return fail(error);
  }
}

export async function saveFormDefinitionAction(input: {
  id?: string;
  slug: string;
  schemaJson: JsonSchema;
}): Promise<ActionResult> {
  try {
    const path = input.id ? `/api/v1/admin/form-definitions/${input.id}` : "/api/v1/admin/form-definitions";
    const response = await actionFetch("forms.edit", path, {
      method: input.id ? "PUT" : "POST",
      body: JSON.stringify({ slug: input.slug, schemaJson: input.schemaJson }),
    });
    const form = await readJson<{ id: string }>(response);
    revalidatePath("/dashboard/admin/forms");
    return { ok: true, id: form.id };
  } catch (error) {
    return fail(error);
  }
}

export async function publishFormAction(id: string): Promise<ActionResult> {
  try {
    const response = await actionFetch("forms.edit", `/api/v1/admin/form-definitions/${id}/publish`, { method: "POST" });
    const form = await readJson<{ slug: string }>(response);
    updateTag(formTag(form.slug));
    revalidatePath("/dashboard/admin/forms");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

function revalidateOpsJobs() {
  revalidatePath("/dashboard/ops");
  revalidatePath("/dashboard/ops/jobs");
}

export async function createOpsJobAction(input: {
  organizationId: string;
  title: string;
  description: string;
  requirements?: string;
  city?: string;
  state?: string;
  remoteFlag?: boolean;
  roleType: "PLAYER_TRIAL" | "PLAYER_SEASON" | "COACH_STAFF" | "OTHER";
  published: boolean;
}): Promise<ActionResult> {
  try {
    const response = await actionFetch("jobs.edit", "/api/v1/jobs", {
      method: "POST",
      body: JSON.stringify(input),
    });
    const created = await readJson<{ id: string; slug: string }>(response);
    revalidateOpsJobs();
    return { ok: true, id: created.id, slug: created.slug };
  } catch (error) {
    return fail(error);
  }
}

export async function updateOpsJobAction(
  jobId: string,
  input: { published?: boolean; title?: string },
): Promise<ActionResult> {
  try {
    const response = await actionFetch("jobs.edit", `/api/v1/jobs/${jobId}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
    await readJson(response);
    revalidateOpsJobs();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Places a coach. With rate cards on the rates may be left out (the cards decide); typed rates that differ ask
 * Finance. `waitingForRates` means nothing is placed until Finance approves; `ratesRequested` means the placement
 * runs at the card rates until they approve the others.
 */
export async function assignPlacementAction(input: {
  organizationId: string;
  coachUserId: string;
  jobId?: string;
  billCentsPerHour?: number;
  payCentsPerHour?: number;
  rateReason?: string;
  startsOn: string;
  override?: { checks: string[]; reason: string };
}): Promise<ActionResult & { waitingForRates?: boolean; ratesRequested?: boolean }> {
  try {
    const body: Record<string, unknown> = {
      organizationId: input.organizationId,
      coachUserId: input.coachUserId,
      startsOn: input.startsOn,
    };
    if (input.billCentsPerHour !== undefined) body.billCentsPerHour = input.billCentsPerHour;
    if (input.payCentsPerHour !== undefined) body.payCentsPerHour = input.payCentsPerHour;
    if (input.rateReason) body.rateReason = input.rateReason;
    if (input.jobId) {
      body.jobId = input.jobId;
    }
    if (input.override) {
      body.override = input.override;
    }
    const response = await actionFetch("placements.change", "/api/v1/placements", {
      method: "POST",
      body: JSON.stringify(body),
    });
    await readJson(response);
    revalidatePath("/dashboard/ops");
    revalidatePath("/dashboard/ops/hiring");
    return {
      ok: true,
      waitingForRates: response.status === 202,
      ratesRequested: response.headers.get("X-Rate-Request-Id") !== null,
    };
  } catch (error) {
    return fail(error);
  }
}

function revalidateHiring() {
  revalidatePath("/dashboard/ops/hiring");
  revalidatePath("/dashboard/club/hiring");
}

export async function updateApplicationStageAction(
  applicationId: string,
  stage: string,
): Promise<ActionResult> {
  try {
    const response = await actionFetch("hiring.review", `/api/v1/applications/${applicationId}/stage`, {
      method: "PUT",
      body: JSON.stringify({ stage }),
    });
    await readJson(response);
    revalidateHiring();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function addApplicationNoteAction(applicationId: string, body: string): Promise<ActionResult> {
  try {
    const response = await actionFetch("hiring.review", `/api/v1/applications/${applicationId}/notes`, {
      method: "POST",
      body: JSON.stringify({ body }),
    });
    await readJson(response);
    revalidateHiring();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function upsertApplicationRatingAction(
  applicationId: string,
  score: number,
): Promise<ActionResult> {
  try {
    const response = await actionFetch("hiring.review", `/api/v1/applications/${applicationId}/rating`, {
      method: "PUT",
      body: JSON.stringify({ score }),
    });
    await readJson(response);
    revalidateHiring();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function loadPipelineApplicationAction(
  applicationId: string,
): Promise<ActionResult & { detail?: import("@/lib/api/types").PipelineApplicationDetail }> {
  try {
    const response = await actionFetch("hiring.review", `/api/v1/applications/${applicationId}`);
    const detail = await readJson<import("@/lib/api/types").PipelineApplicationDetail>(response);
    return { ok: true, detail };
  } catch (error) {
    return fail(error);
  }
}

export async function convertLeadToApplicationAction(
  leadId: string,
  jobId: string,
): Promise<ActionResult> {
  try {
    const response = await actionFetch("leads.manage", `/api/v1/ops/leads/${leadId}/applications`, {
      method: "POST",
      body: JSON.stringify({ jobId }),
    });
    const payload = await readJson<{ applicationId?: string; id?: string }>(response, { redirectOn401: false });
    const applicationId = payload.applicationId ?? payload.id;
    if (!applicationId) {
      return { ok: false, problem: { detail: "The hiring candidate was not returned. Refresh and try again." } };
    }
    revalidatePath("/dashboard/ops/leads");
    revalidatePath("/dashboard/ops/players");
    revalidateHiring();
    return { ok: true, id: applicationId };
  } catch (error) {
    return fail(error);
  }
}

export async function updateLeadStatusAction(leadId: string, status: string): Promise<ActionResult> {
  try {
    await readJson(
      await actionFetch("leads.manage", `/api/v1/ops/leads/${leadId}/status`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      }),
    );
    revalidatePath("/dashboard/ops");
    revalidatePath("/dashboard/ops/leads");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export { parseProblem };

export async function bulkApproveTimesheetsAction(
  organizationId: string,
  items: { id: string; version?: number; acknowledgeFlags?: boolean }[],
): Promise<ActionResult & { approved?: number; failed?: number; errors?: string[] }> {
  try {
    const response = await actionFetch("hours.review", `/api/v1/organizations/${organizationId}/timesheets/bulk-approve`, {
      method: "POST",
      body: JSON.stringify({ items }),
    });
    const result = await readJson<BulkApproveResult>(response);
    revalidateHours();
    return {
      ok: true,
      approved: result.approved,
      failed: result.failed,
      errors: result.results.filter((item) => !item.ok && item.error).map((item) => String(item.error)),
    };
  } catch (error) {
    return fail(error);
  }
}

export async function createVenueAction(input: {
  organizationId: string;
  name: string;
  addressText?: string;
  timeZone: string;
}): Promise<ActionResult> {
  try {
    const { organizationId, ...body } = input;
    const response = await actionFetch("venues.edit", `/api/v1/organizations/${organizationId}/locations`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    const created = await readJson<{ id: string }>(response);
    revalidatePath("/dashboard/club/venues");
    revalidatePath("/dashboard/ops/clubs/[id]", "page");
    return { ok: true, id: created.id };
  } catch (error) {
    return fail(error);
  }
}

export async function updateVenueAction(
  locationId: string,
  patch: {
    name?: string;
    addressText?: string;
    timeZone?: string;
    active?: boolean;
    latitude?: number;
    longitude?: number;
    clearCoordinates?: boolean;
    checkRadiusM?: number;
    locationCheckEnabled?: boolean;
    qrMode?: "OFF" | "STATIC" | "ROTATING";
  },
): Promise<ActionResult> {
  try {
    const response = await actionFetch("venues.edit", `/api/v1/locations/${locationId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    await readJson(response);
    revalidatePath("/dashboard/club/venues");
    revalidatePath("/dashboard/ops/clubs/[id]", "page");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function endPlacementAction(placementId: string, endsOn: string, reason: string): Promise<ActionResult> {
  try {
    const response = await actionFetch("placements.change", `/api/v1/placements/${placementId}/end`, {
      method: "POST",
      body: JSON.stringify({ endsOn, reason }),
    });
    await readJson(response);
    revalidatePath("/dashboard/ops/placements");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

// ------------------------------------------------------------------ coach time, Phase 2

export type PositionInput = {
  positionStatus: "OK" | "DENIED" | "UNAVAILABLE" | "TIMEOUT";
  position?: { latitude: number; longitude: number; accuracyM: number };
};

/** Set only for an event the phone saved without signal. Both by the phone's clock. */
type SavedEventTimes = { occurredAt?: string; sentAt?: string };

/** Clock in. The reading (if any) is sent once for a distance check and never stored. */
export async function clockInAction(
  input: {
    placementId: string;
    locationId: string;
    clientEventId: string;
    qrToken?: string;
  } & SavedEventTimes &
    Partial<PositionInput>,
): Promise<ActionResult & { session?: ClockSession }> {
  try {
    const response = await actionFetch("hours.log", "/api/v1/me/clock/in", {
      method: "POST",
      body: JSON.stringify(input),
    });
    const session = await readJson<ClockSession>(response);
    revalidateHours();
    return { ok: true, id: session.id, session };
  } catch (error) {
    return fail(error);
  }
}

/** Clock out. A clock left running needs the real end time (local, at the venue) and a reason. */
export async function clockOutAction(
  sessionId: string,
  input: {
    clientEventId: string;
    breakMinutes: number;
    notes?: string;
    endedAtLocal?: string;
    endOffset?: string;
    reason?: string;
  } & SavedEventTimes &
    Partial<PositionInput>,
): Promise<ActionResult & { timesheet?: Timesheet }> {
  try {
    const response = await actionFetch("hours.log", `/api/v1/me/clock/${sessionId}/out`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    const result = await readJson<{ session: ClockSession; timesheet: Timesheet }>(response);
    revalidateHours();
    return { ok: true, id: result.timesheet.id, timesheet: result.timesheet };
  } catch (error) {
    return fail(error);
  }
}

export async function setLocationConsentAction(granted: boolean): Promise<ActionResult> {
  try {
    const response = await actionFetch("hours.log", "/api/v1/me/location-consent", { method: granted ? "POST" : "DELETE" });
    await readJson(response);
    revalidatePath("/dashboard/coach/timesheets");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function withdrawTimesheetAction(timesheetId: string, version?: number): Promise<ActionResult> {
  try {
    const response = await actionFetch("hours.log", `/api/v1/me/timesheets/${timesheetId}/withdraw`, {
      method: "POST",
      body: JSON.stringify({ version }),
    });
    await readJson(response);
    revalidateHours();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function disputeTimesheetAction(
  timesheetId: string,
  reason: string,
  version?: number,
): Promise<ActionResult> {
  try {
    const response = await actionFetch("hours.log", `/api/v1/me/timesheets/${timesheetId}/dispute`, {
      method: "POST",
      body: JSON.stringify({ reason, version }),
    });
    await readJson(response);
    revalidateHours();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** Issues a new venue QR code (the old one stops working). The code is returned once. */
export async function rotateVenueQrAction(locationId: string): Promise<ActionResult & { qr?: QrRotateResult }> {
  try {
    const response = await actionFetch("venues.edit", `/api/v1/locations/${locationId}/qr/rotate`, { method: "POST" });
    const qr = await readJson<QrRotateResult>(response);
    revalidatePath("/dashboard/club/venues");
    revalidatePath("/dashboard/ops/clubs/[id]", "page");
    return { ok: true, qr };
  } catch (error) {
    return fail(error);
  }
}

/** Sets up (or replaces) the venue's screen. The link is returned once. */
export async function issueVenueScreenAction(
  locationId: string,
): Promise<ActionResult & { screen?: VenueScreenLink }> {
  try {
    const response = await actionFetch("venues.edit", `/api/v1/locations/${locationId}/screen`, { method: "POST" });
    const screen = await readJson<VenueScreenLink>(response);
    revalidatePath("/dashboard/club/venues");
    revalidatePath("/dashboard/ops/clubs/[id]", "page");
    return { ok: true, screen };
  } catch (error) {
    return fail(error);
  }
}

// ---------------------------------------------------------------- AI text drafts (ops)

export type AiDraftTarget =
  | { timesheetId: string; kind: "ENTRY_SUMMARY" | "DISPUTE_REPLY" }
  | { organizationId: string };

export async function createAiDraftAction(target: AiDraftTarget): Promise<ActionResult & { draft?: AiDraft }> {
  try {
    const response =
      "timesheetId" in target
        ? await actionFetch("hours.decide", `/api/v1/ops/timesheets/${target.timesheetId}/ai-drafts`, {
            method: "POST",
            body: JSON.stringify({ kind: target.kind }),
          })
        : await actionFetch("hours.decide", `/api/v1/ops/organizations/${target.organizationId}/ai-drafts`, { method: "POST" });
    return { ok: true, draft: await readJson<AiDraft>(response) };
  } catch (error) {
    return fail(error);
  }
}

export async function decideAiDraftAction(
  draftId: string,
  decision: "accept" | "discard",
  text: string,
): Promise<ActionResult & { draft?: AiDraft }> {
  try {
    const response = await actionFetch("hours.decide", `/api/v1/ops/ai-drafts/${draftId}/${decision}`, {
      method: "POST",
      body: decision === "accept" ? JSON.stringify({ text }) : undefined,
    });
    return { ok: true, draft: await readJson<AiDraft>(response) };
  } catch (error) {
    return fail(error);
  }
}

// ---------------------------------------------------------------- club invoices (finance)

export async function sendInvoiceAction(
  invoiceId: string,
): Promise<ActionResult & { deliveryStatus?: InvoiceDeliveryStatus }> {
  try {
    const response = await actionFetch("billing.manage", `/api/v1/finance/invoices/${invoiceId}/send`, { method: "POST" });
    const body = await readJson<{ deliveryStatus: InvoiceDeliveryStatus }>(response);
    revalidatePath("/dashboard/finance/invoices");
    return { ok: true, deliveryStatus: body.deliveryStatus };
  } catch (error) {
    return fail(error);
  }
}

export async function requestCreditNoteAction(
  invoiceId: string,
  amountCents: number,
  reason: string,
): Promise<ActionResult> {
  try {
    const response = await actionFetch("billing.manage", `/api/v1/finance/invoices/${invoiceId}/credit-notes`, {
      method: "POST",
      body: JSON.stringify({ amountCents, reason }),
    });
    await readJson(response);
    revalidatePath("/dashboard/finance/invoices");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function decideCreditNoteAction(
  creditNoteId: string,
  decision: "approve" | "reject",
  note?: string,
): Promise<ActionResult> {
  try {
    const response = await actionFetch("billing.manage", `/api/v1/finance/credit-notes/${creditNoteId}/${decision}`, {
      method: "POST",
      body: JSON.stringify({ note }),
    });
    await readJson(response);
    revalidatePath("/dashboard/finance/invoices");
    revalidatePath("/dashboard/club/invoices");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

function revalidateOpsTime() {
  revalidatePath("/dashboard/ops");
  revalidatePath("/dashboard/ops/time");
  revalidateHours();
}

export async function opsApproveOnBehalfAction(input: {
  timesheetId: string;
  reason: string;
  evidence: string;
  version?: number;
  acknowledgeFlags?: boolean;
}): Promise<ActionResult> {
  try {
    const { timesheetId, ...body } = input;
    const response = await actionFetch("hours.decide", `/api/v1/ops/timesheets/${timesheetId}/approve-on-behalf`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await readJson(response);
    revalidateOpsTime();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function opsResolveDisputeAction(input: {
  timesheetId: string;
  outcome: "APPROVE" | "UPHOLD";
  reason: string;
  version?: number;
}): Promise<ActionResult> {
  try {
    const { timesheetId, ...body } = input;
    const response = await actionFetch("hours.decide", `/api/v1/ops/timesheets/${timesheetId}/resolve-dispute`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await readJson(response);
    revalidateOpsTime();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** Trivium sends a submitted entry back to the coach with a question. */
export async function opsSendBackAction(input: {
  timesheetId: string;
  reason: string;
  category?: QueryCategory;
  version?: number;
}): Promise<ActionResult> {
  try {
    const { timesheetId, ...body } = input;
    const response = await actionFetch("hours.decide", `/api/v1/ops/timesheets/${timesheetId}/send-back`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await readJson(response);
    revalidateOpsTime();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** Trivium closes its own open question and decides without an answer. */
export async function opsTakeBackAction(input: {
  timesheetId: string;
  reason: string;
  version?: number;
}): Promise<ActionResult> {
  try {
    const { timesheetId, ...body } = input;
    const response = await actionFetch("hours.decide", `/api/v1/ops/timesheets/${timesheetId}/take-back`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await readJson(response);
    revalidateOpsTime();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function opsReopenTimesheetAction(input: {
  timesheetId: string;
  reason: string;
  version?: number;
}): Promise<ActionResult> {
  try {
    const { timesheetId, ...body } = input;
    const response = await actionFetch("hours.decide", `/api/v1/ops/timesheets/${timesheetId}/reopen`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await readJson(response);
    revalidateOpsTime();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** Ops close a clock left running. `endedAt` is an exact instant (ISO, with offset). */
export async function opsCloseClockAction(input: {
  sessionId: string;
  endedAt: string;
  reason: string;
}): Promise<ActionResult> {
  try {
    const { sessionId, ...body } = input;
    const response = await actionFetch("hours.decide", `/api/v1/ops/clock-sessions/${sessionId}/close`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await readJson(response);
    revalidateOpsTime();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** Verification details for one entry (ops only; each read is audited). */
export async function loadVerificationChecksAction(
  timesheetId: string,
): Promise<ActionResult & { checks?: VerificationCheckResult[] }> {
  try {
    const response = await actionFetch("hours.decide", `/api/v1/ops/timesheets/${timesheetId}/checks`);
    const checks = await readJson<VerificationCheckResult[]>(response);
    return { ok: true, checks };
  } catch (error) {
    return fail(error);
  }
}

// ---------------------------------------------------------------- pay ledger (Phase 3)

function revalidatePay() {
  revalidatePath("/dashboard/finance", "layout");
  revalidatePath("/dashboard/ops/pay");
  revalidatePath("/dashboard/coach/pay");
}

/**
 * Finance adds an effective-dated rate. Amounts are minor units per hour (2850 = $28.50/h). With rate approvals on
 * it only asks: another finance person approves before the rate applies.
 */
export async function addPlacementRateAction(input: {
  placementId: string;
  effectiveFrom: string;
  payMinorPerHour: number;
  billMinorPerHour: number;
  reason: string;
}): Promise<ActionResult & { waiting?: boolean }> {
  try {
    const { placementId, ...body } = input;
    const response = await actionFetch("rates.manage", `/api/v1/placements/${placementId}/rates`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await readJson(response);
    revalidatePay();
    revalidatePath("/dashboard/finance/approvals");
    return { ok: true, waiting: response.status === 202 };
  } catch (error) {
    return fail(error);
  }
}

/** Finance locks a closed pay period. Irreversible. */
export async function lockPayPeriodAction(periodId: string): Promise<ActionResult> {
  try {
    const response = await actionFetch("payroll.manage", `/api/v1/finance/pay-periods/${periodId}/lock`, { method: "POST" });
    await readJson(response);
    revalidatePay();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** Ops or finance propose a correction. The API works out the amount; a second finance person approves. */
export async function proposeAdjustmentAction(input: {
  kind: "MINUTES" | "RATE" | "AMOUNT";
  timesheetId?: string;
  placementId?: string;
  newMinutes?: number;
  newRateMinorPerHour?: number;
  amountMinor?: number;
  reason: string;
}): Promise<ActionResult> {
  try {
    const response = await actionFetch("adjustments.propose", "/api/v1/finance/adjustments", {
      method: "POST",
      body: JSON.stringify(input),
    });
    const created = await readJson<{ id: string }>(response);
    revalidatePay();
    return { ok: true, id: created.id };
  } catch (error) {
    return fail(error);
  }
}

export async function decideAdjustmentAction(input: {
  adjustmentId: string;
  decision: "approve" | "reject";
  version: number;
  note?: string;
}): Promise<ActionResult> {
  try {
    const response = await actionFetch("adjustments.decide", `/api/v1/finance/adjustments/${input.adjustmentId}/${input.decision}`, {
      method: "POST",
      body: JSON.stringify({ version: input.version, note: input.note }),
    });
    await readJson(response);
    revalidatePay();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

// ---------------------------------------------------------------- payouts (Phase 4)

function revalidatePayouts(batchId?: string) {
  revalidatePay();
  revalidatePath("/dashboard/finance/payouts");
  revalidatePath("/dashboard/finance/periods/[periodId]", "page");
  if (batchId) {
    revalidatePath(`/dashboard/finance/payouts/${batchId}`);
  }
}

/**
 * Finance calculates one batch for a locked period and currency. Send the same key when retrying the
 * same request, so a lost response never creates a second batch.
 */
export async function calculatePayoutAction(input: {
  periodId: string;
  currency: string;
  includeHeldForCoachIds: string[];
  idempotencyKey: string;
}): Promise<ActionResult> {
  try {
    const response = await actionFetch("payroll.manage", `/api/v1/finance/pay-periods/${encodeURIComponent(input.periodId)}/payout-batches`,
      {
        method: "POST",
        headers: { "Idempotency-Key": input.idempotencyKey },
        body: JSON.stringify({ currency: input.currency, includeHeldForCoachIds: input.includeHeldForCoachIds }),
      },
    );
    const created = await readJson<{ id: string }>(response);
    revalidatePayouts(created.id);
    return { ok: true, id: created.id };
  } catch (error) {
    return fail(error);
  }
}

export async function decidePayoutBatchAction(input: {
  batchId: string;
  decision: "approve" | "cancel";
  reason?: string;
}): Promise<ActionResult> {
  try {
    const response = await actionFetch("payroll.manage", `/api/v1/payout-batches/${encodeURIComponent(input.batchId)}/${input.decision}`,
      { method: "POST", body: input.decision === "cancel" ? JSON.stringify({ reason: input.reason }) : undefined },
    );
    await readJson(response);
    revalidatePayouts(input.batchId);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** Records what happened to a payment made outside the system. Nothing here moves money. */
export async function recordPayoutAction(
  input: { batchId: string; lineId: string } & (
    | { outcome: "mark-paid"; externalReference?: string; paidOn?: string; method?: PaymentMethod; note?: string }
    | { outcome: "mark-failed" | "mark-returned" | "void"; reason: string }
    | { outcome: "pay-online" }
  ),
): Promise<ActionResult> {
  try {
    const body =
      input.outcome === "mark-paid"
        ? {
            externalReference: input.externalReference,
            paidOn: input.paidOn,
            method: input.method,
            note: input.note,
          }
        : input.outcome === "pay-online"
          ? {}
          : { reason: input.reason };
    const response = await actionFetch("payroll.manage", `/api/v1/payout-lines/${encodeURIComponent(input.lineId)}/${input.outcome}`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await readJson(response);
    revalidatePayouts(input.batchId);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

// ---------------------------------------------------------------- two-step sign-in

export async function startMfaSetupAction(password: string): Promise<ActionResult & { setup?: MfaSetup }> {
  try {
    const response = await actionFetch("account.secure", "/api/v1/me/mfa/setup", { method: "POST", body: JSON.stringify({ password }) });
    return { ok: true, setup: await readJson<MfaSetup>(response) };
  } catch (error) {
    return fail(error);
  }
}

/** Turning it on signs out every older session, so this one gets new cookies. */
export async function confirmMfaAction(code: string): Promise<ActionResult & { recoveryCodes?: string[] }> {
  try {
    const response = await actionFetch("account.secure", "/api/v1/me/mfa/confirm", { method: "POST", body: JSON.stringify({ code }) });
    const body = await readJson<{ recoveryCodes: string[]; session: AuthSessionBody }>(response);
    const origin = (await headers()).get("origin") ?? undefined;
    await writeSession(body.session.accessToken, body.session.refreshToken, body.session.expiresIn, origin);
    return { ok: true, recoveryCodes: body.recoveryCodes };
  } catch (error) {
    return fail(error);
  }
}

export async function replaceRecoveryCodesAction(code: string): Promise<ActionResult & { recoveryCodes?: string[] }> {
  try {
    const response = await actionFetch("account.secure", "/api/v1/me/mfa/recovery-codes", {
      method: "POST",
      body: JSON.stringify({ code }),
    });
    const body = await readJson<{ recoveryCodes: string[] }>(response);
    return { ok: true, recoveryCodes: body.recoveryCodes };
  } catch (error) {
    return fail(error);
  }
}

/** Signs out everywhere, this browser included. */
export async function turnOffMfaAction(code: string): Promise<ActionResult> {
  try {
    await readJson(await actionFetch("account.secure", "/api/v1/me/mfa/disable", { method: "POST", body: JSON.stringify({ code }) }));
    await clearSession();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function resetColleagueMfaAction(input: { email: string; reason: string }): Promise<ActionResult> {
  try {
    await readJson(await actionFetch("staff.manage", "/api/v1/admin/mfa/reset", { method: "POST", body: JSON.stringify(input) }));
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
