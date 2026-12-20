"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { disableStaffAccountAction, type InvitationResult } from "@/lib/saas/invitation-actions";

const outline =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-line bg-white px-4 text-sm font-medium text-ink hover:border-brand disabled:opacity-60";

export function DisableStaffButton({ id, email, superAdmin }: { id: string; email: string; superAdmin: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<InvitationResult | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    setPending(true);
    setProblem(null);
    const result = await disableStaffAccountAction(id, reason).catch((): InvitationResult => ({
      ok: false,
      detail: "That did not go through. Check your connection and try again.",
    }));
    setPending(false);
    if (!result.ok) {
      setProblem(result);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        className={outline}
        aria-label={`Disable account: ${email}`}
        onClick={() => {
          setProblem(null);
          setOpen(true);
        }}
      >
        Disable account
      </button>
      {open ? (
        <Modal eyebrow={email} title="Disable this account?" onClose={() => setOpen(false)}>
          <form onSubmit={(event) => void onSubmit(event)} className="mt-2 space-y-4">
            <div className="space-y-2 text-sm leading-6 text-ink-muted">
              <p>
                They are signed out everywhere at once and cannot sign in again. Staff invitations they asked for or
                approved are cancelled. Their past work stays on record, and they get an email.
              </p>
              {superAdmin ? (
                <p>If you are then the only super admin, you cannot add finance or admin accounts on your own.</p>
              ) : null}
              <p className="font-medium text-ink">There is no button to turn it back on. A developer has to do that.</p>
            </div>
            <ProblemAlert detail={problem?.detail} fieldErrors={problem?.fieldErrors} />
            <label className="block text-sm font-medium text-ink">
              Reason
              <textarea
                name="reason"
                required
                minLength={5}
                maxLength={500}
                rows={2}
                aria-describedby={`reason-help-${id}`}
                className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-ink"
              />
            </label>
            <p id={`reason-help-${id}`} className="text-sm text-ink-muted">
              Kept in the audit log. It is not in any email.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className={outline} onClick={() => setOpen(false)}>
                Go back
              </button>
              <button
                type="submit"
                disabled={pending}
                className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink disabled:opacity-60"
              >
                {pending ? "Saving…" : "Disable account"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
