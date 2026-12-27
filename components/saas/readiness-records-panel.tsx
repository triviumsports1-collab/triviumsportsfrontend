"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ReadinessBadge } from "@/components/saas/readiness-panel";
import { useToast } from "@/components/saas/toast";
import type { CoachReadinessRecords, ReadinessRecord } from "@/lib/api/types";
import { statusLabel } from "@/lib/saas/labels";
import {
  addReadinessRecordAction,
  evidenceLinkAction,
  revokeReadinessRecordAction,
  startEvidenceUploadAction,
} from "@/lib/saas/readiness-record-actions";
import { formatDate } from "@/lib/saas/time-format";
import { outlineButton, primaryButton } from "@/lib/ui-classes";

type Check = CoachReadinessRecords["checks"][number];

const field = "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink";
const labelClass = "block text-sm font-medium text-ink";
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const MODE_TEXT: Record<Check["mode"], string> = {
  BLOCK: "Required to place",
  WARN: "Shown as a warning",
  OFF: "Switched off",
};

function Problem({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {text}
    </p>
  ) : null;
}

function contentTypeOf(file: File): string | null {
  if (Object.values(TYPES).includes(file.type)) return file.type;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return TYPES[extension] ?? null;
}

/** Each check that needs a record: what the gate sees, the record in force, its history, and actions. */
export function ReadinessRecordsPanel({ records }: { records: CoachReadinessRecords }) {
  if (records.checks.length === 0) {
    return <p className="text-sm text-ink-muted">No check in the configuration takes a record.</p>;
  }
  return (
    <ul className="grid gap-3">
      {records.checks.map((check) => (
        <CheckCard key={check.code} coachUserId={records.coachUserId} check={check} />
      ))}
    </ul>
  );
}

function CheckCard({ coachUserId, check }: { coachUserId: string; check: Check }) {
  const [mode, setMode] = useState<"add" | "revoke" | null>(null);
  const current = check.current;
  return (
    <li className="grid gap-3 rounded-2xl border border-line bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink">{check.label}</span>
          {check.result === "OFF" ? (
            <span className="text-xs text-ink-muted">Off</span>
          ) : (
            <ReadinessBadge status={check.result} title={check.detail ?? undefined} />
          )}
        </span>
        <span className="text-ink-muted">{MODE_TEXT[check.mode]}</span>
      </div>
      {check.detail ? <p className="text-ink-muted">{check.detail}</p> : null}
      {check.flaggedUntil ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
          Lapsed while placed. New shifts and clock-ins are held after {formatDate(check.flaggedUntil)} unless a new record passes.
        </p>
      ) : null}
      {current ? <RecordLine record={current} /> : <p className="text-ink-muted">No record yet.</p>}
      {check.history.length > 1 ? (
        <details>
          <summary className="min-h-11 cursor-pointer content-center text-ink-muted">
            Earlier records ({check.history.length - 1})
          </summary>
          <ul className="mt-1 divide-y divide-line rounded-xl border border-line">
            {check.history.slice(1).map((record) => (
              <li key={record.id} className="px-3 py-2">
                <RecordLine record={record} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {mode === "add" ? (
        <AddRecordForm coachUserId={coachUserId} check={check} onDone={() => setMode(null)} />
      ) : mode === "revoke" ? (
        <RevokeForm coachUserId={coachUserId} check={check} onDone={() => setMode(null)} />
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode("add")} className={primaryButton}>
            {current && current.status !== "REVOKED" ? "Add a new record" : "Add a record"}
          </button>
          {current && current.status !== "REVOKED" ? (
            <button type="button" onClick={() => setMode("revoke")} className={outlineButton}>
              Withdraw
            </button>
          ) : null}
        </div>
      )}
    </li>
  );
}

function RecordLine({ record }: { record: ReadinessRecord }) {
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  return (
    <div className="grid gap-1">
      <p>
        <span className="font-medium">{statusLabel(record.status)}</span>
        {record.completedOn ? ` · completed ${formatDate(record.completedOn)}` : ""}
        {record.expiresOn ? ` · expires ${formatDate(record.expiresOn)}` : record.status === "VERIFIED" ? " · does not expire" : ""}
      </p>
      <p className="text-xs text-ink-muted">
        Recorded {formatDate(record.recordedAt.slice(0, 10))}
        {record.recordedBy ? ` by ${record.recordedBy}` : ""}
        {record.notes ? ` · ${record.notes}` : ""}
      </p>
      {record.hasEvidence ? (
        <div>
          <button
            type="button"
            disabled={opening}
            onClick={async () => {
              setOpening(true);
              const result = await evidenceLinkAction(record.id);
              setOpening(false);
              if (!result.ok) {
                setError(result.detail);
                return;
              }
              window.open(result.value, "_blank", "noopener,noreferrer");
            }}
            className="min-h-11 text-sm font-medium text-brand-ink underline disabled:opacity-60"
          >
            {opening ? "Opening…" : "Open the evidence file"}
          </button>
          <Problem text={error} />
        </div>
      ) : null}
    </div>
  );
}

function AddRecordForm({ coachUserId, check, onDone }: { coachUserId: string; check: Check; onDone: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"VERIFIED" | "PENDING" | "FAILED">("VERIFIED");
  const today = new Date().toISOString().slice(0, 10);

  async function upload(file: File): Promise<
    { ok: true; objectId: string; contentType: string; token: string } | { ok: false; detail: string }
  > {
    const contentType = contentTypeOf(file);
    if (!contentType) return { ok: false, detail: "Use a PDF, Word (.docx), JPEG or PNG file." };
    if (file.size === 0 || file.size > MAX_BYTES) return { ok: false, detail: "The file must be 10 MB or smaller." };
    const ticket = await startEvidenceUploadAction(coachUserId, contentType);
    if (!ticket.ok) return ticket;
    const put = await fetch(ticket.value.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: file,
    }).catch(() => null);
    if (!put?.ok) return { ok: false, detail: "The file could not be stored. Try again." };
    return { ok: true, objectId: ticket.value.objectId, contentType, token: ticket.value.evidenceToken };
  }

  return (
    <form
      className="grid max-w-xl gap-3 rounded-xl border border-line bg-canvas p-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const text = (key: string) => String(data.get(key) ?? "").trim();
        const file = data.get("evidence");
        setPending(true);
        setError(null);
        let evidence: { objectId: string; contentType: string; token: string } | null = null;
        if (file instanceof File && file.size > 0) {
          const stored = await upload(file);
          if (!stored.ok) {
            setPending(false);
            setError(stored.detail);
            return;
          }
          evidence = stored;
        }
        const result = await addReadinessRecordAction(coachUserId, {
          checkCode: check.code,
          status,
          completedOn: text("completedOn") || undefined,
          expiresOn: text("expiresOn") || undefined,
          evidenceObjectId: evidence?.objectId,
          evidenceContentType: evidence?.contentType,
          evidenceToken: evidence?.token,
          notes: text("notes") || undefined,
        });
        setPending(false);
        if (!result.ok) {
          setError(result.detail);
          return;
        }
        toast("Record saved.");
        onDone();
        router.refresh();
      }}
    >
      <Problem text={error} />
      <label className={labelClass}>
        Result
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={field}>
          <option value="VERIFIED">Verified: passed</option>
          <option value="PENDING">Pending: waiting for the result</option>
          <option value="FAILED">Failed: did not pass</option>
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          {status === "VERIFIED" ? "Completed on" : "Completed on (optional)"}
          <input name="completedOn" type="date" max={today} required={status === "VERIFIED"} className={field} />
        </label>
        <label className={labelClass}>
          Expires on (empty: does not expire)
          <input name="expiresOn" type="date" className={field} />
        </label>
      </div>
      <label className={labelClass}>
        Evidence file (optional: PDF, Word, JPEG or PNG, up to 10 MB)
        <input
          name="evidence"
          type="file"
          accept=".pdf,.docx,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          className="mt-1 block min-h-11 w-full text-sm"
        />
      </label>
      <label className={labelClass}>
        Notes (staff only)
        <input name="notes" maxLength={1000} className={field} />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onDone} className={outlineButton}>
          Cancel
        </button>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : "Save record"}
        </button>
      </div>
    </form>
  );
}

function RevokeForm({ coachUserId, check, onDone }: { coachUserId: string; check: Check; onDone: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  return (
    <form
      className="grid max-w-xl gap-3 rounded-xl border border-line bg-canvas p-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (reason.trim().length < 10) {
          setError("Give a reason of at least 10 characters.");
          return;
        }
        setPending(true);
        const result = await revokeReadinessRecordAction(coachUserId, check.code, reason.trim());
        setPending(false);
        if (!result.ok) {
          setError(result.detail);
          return;
        }
        toast("Record withdrawn.");
        onDone();
        router.refresh();
      }}
    >
      <Problem text={error} />
      <p className="text-ink-muted">
        Withdrawing keeps the record in the history. The check then fails until a new record passes
        {check.mode === "BLOCK" ? ", so this coach cannot be placed until then" : ""}.
      </p>
      <label className={labelClass}>
        Reason
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={512} className={field} />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onDone} className={outlineButton}>
          Cancel
        </button>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : "Withdraw the record"}
        </button>
      </div>
    </form>
  );
}
