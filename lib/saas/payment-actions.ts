"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiProblemError, fieldErrorMap } from "@/lib/api/problem";
import { readJson, actionFetch } from "@/lib/api/server";
import type { Action } from "@/lib/auth/access";
import type { InvoicePayment, PaymentMethod } from "@/lib/api/types";

/** `detail` is the API's own message, written for the person. */
export type PaymentResult = { ok: boolean; detail?: string };

const FAILED = "That did not go through. Try again.";
const UUID = /^[0-9a-f-]{36}$/i;
const STUB_SESSION = /^cs_stub_[0-9a-f-]{36}$/i;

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
    const field = Object.values(fieldErrorMap(error.problem))[0];
    return { ok: false, detail: field ?? error.problem.detail ?? error.problem.title ?? FAILED };
  }
  return { ok: false, detail: FAILED };
}

function refresh() {
  revalidatePath("/dashboard/finance", "layout");
  revalidatePath("/dashboard/club/invoices");
}

async function send(action: Action, path: string, body?: object): Promise<PaymentResult> {
  try {
    const response = await actionFetch(action, path, { method: "POST", body: JSON.stringify(body ?? {}) });
    if (!response.ok) await readJson(response);
    refresh();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/** Opens the payment page. Sends no amount: the API works out what is owed. */
export async function payInvoiceAction(invoiceId: string): Promise<PaymentResult & { url?: string }> {
  if (!UUID.test(invoiceId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("invoices.pay", `/api/v1/invoices/${invoiceId}/checkout`, { method: "POST" });
    const page = await readJson<{ url: string }>(response);
    return { ok: true, url: page.url };
  } catch (error) {
    revalidatePath("/dashboard/club/invoices");
    return fail(error);
  }
}

export type StubOutcome = "pay" | "bank" | "bank-confirms" | "bank-refuses" | "expire";

/** Buttons of the test payment page. The API answers 404 anywhere but on a local machine. */
export async function stubCheckoutAction(
  page: { session: string; organizationId: string; invoiceId: string },
  outcome: StubOutcome,
): Promise<PaymentResult> {
  const { session, organizationId, invoiceId } = page;
  if (!STUB_SESSION.test(session) || !UUID.test(organizationId) || !UUID.test(invoiceId)) return { ok: false, detail: FAILED };
  const result = await send("invoices.pay", `/api/v1/stub-checkout/${session}/${outcome}`);
  if (!result.ok) return result;
  redirect(`/dashboard/club/invoices?org=${organizationId}${outcome === "expire" ? "" : `&paid=${invoiceId}`}`);
}

export async function issueInvoiceAction(organizationId: string): Promise<PaymentResult & { skipped?: number }> {
  if (!UUID.test(organizationId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("invoices.create", `/api/v1/organizations/${organizationId}/invoices/from-approved-hours`, {
      method: "POST",
    });
    const invoice = await readJson<{ skippedTimesheetIds?: string[] }>(response);
    refresh();
    return { ok: true, skipped: invoice.skippedTimesheetIds?.length ?? 0 };
  } catch (error) {
    return fail(error);
  }
}

export async function recordInvoicePaymentAction(
  invoiceId: string,
  input: { amountCents: number; method: PaymentMethod; reference: string; paidOn: string; note: string },
): Promise<PaymentResult> {
  if (!UUID.test(invoiceId)) return { ok: false, detail: FAILED };
  return send("billing.manage", `/api/v1/finance/invoices/${invoiceId}/payments/offline`, {
    amountCents: input.amountCents,
    method: input.method,
    reference: input.reference.trim() || null,
    paidOn: input.paidOn,
    note: input.note.trim() || null,
  });
}

export async function decideInvoicePaymentAction(
  paymentId: string,
  decision: "approve" | "reject" | "void",
  reason?: string,
): Promise<PaymentResult> {
  if (!UUID.test(paymentId)) return { ok: false, detail: FAILED };
  return send("billing.manage", `/api/v1/finance/payments/${paymentId}/${decision}`, decision === "approve" ? {} : { reason: reason?.trim() });
}

export async function paymentHistoryAction(invoiceId: string): Promise<PaymentResult & { payments?: InvoicePayment[] }> {
  if (!UUID.test(invoiceId)) return { ok: false, detail: FAILED };
  try {
    const response = await actionFetch("billing.manage", `/api/v1/finance/invoices/${invoiceId}/payments`);
    return { ok: true, payments: await readJson<InvoicePayment[]>(response) };
  } catch (error) {
    return fail(error);
  }
}

export async function resolveProblemAction(problemId: string, reason: string): Promise<PaymentResult> {
  if (!UUID.test(problemId)) return { ok: false, detail: FAILED };
  return send("billing.manage", `/api/v1/finance/payment-exceptions/${problemId}/resolve`, { reason: reason.trim() });
}

export async function replayEventAction(eventId: string): Promise<PaymentResult> {
  if (!UUID.test(eventId)) return { ok: false, detail: FAILED };
  return send("billing.manage", `/api/v1/stripe-events/${eventId}/replay`);
}
