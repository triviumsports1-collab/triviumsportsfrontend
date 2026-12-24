"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { InviteLinkCard } from "@/components/saas/invite-link-card";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { InvitationLink, StaffAccess } from "@/lib/api/types";
import { inviteStaffAction, type InvitationResult } from "@/lib/saas/invitation-actions";
import { STAFF_ROLE_LABEL, STAFF_ROLES } from "@/lib/saas/staff-roles";

const field = "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink";
const labelClass = "block text-sm font-medium text-ink";

export function InviteStaffButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
      >
        Invite staff
      </button>
      {open ? <InviteStaffDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function InviteStaffDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [access, setAccess] = useState<StaffAccess>("TRIVIUM_OPS");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<InvitationResult | null>(null);
  const [done, setDone] = useState<{ email: string; link?: InvitationLink } | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    setPending(true);
    setProblem(null);
    const result = await inviteStaffAction({
      access,
      email,
      name: String(data.get("name") ?? "").trim() || undefined,
    }).catch((): InvitationResult => ({ ok: false, detail: "That did not go through. Check your connection and try again." }));
    setPending(false);
    if (!result.ok) {
      setProblem(result);
      return;
    }
    setDone({ email, link: result.link });
    router.refresh();
  }

  return (
    <Modal
      eyebrow="Trivium Sports team"
      title={done ? (done.link?.inviteUrl ? "Invitation created" : "Waiting for approval") : "Invite staff"}
      onClose={onClose}
    >
      {done?.link ? (
        <InviteLinkCard link={done.link} onDone={onClose} />
      ) : done ? (
        <div className="mt-4 space-y-4">
          <p role="status" className="break-words rounded-xl border border-line bg-canvas px-3 py-3 text-sm text-ink">
            Invitation made for {done.email}. Reload the list to see it.
          </p>
          <div className="flex justify-end">
            <button
              type="button"
              autoFocus
              onClick={onClose}
              className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-ink"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={(event) => void onSubmit(event)} className="mt-4 space-y-4">
          <ProblemAlert detail={problem?.detail} fieldErrors={problem?.fieldErrors} />
          <label className={labelClass}>
            Work email
            <input name="email" type="email" required maxLength={255} autoComplete="off" autoCapitalize="none" className={field} />
          </label>
          <label className={labelClass}>
            Name (optional)
            <input name="name" maxLength={128} autoComplete="off" className={field} />
          </label>
          <fieldset>
            <legend className={labelClass}>Role</legend>
            <div className="mt-1 space-y-2">
              {STAFF_ROLES.map((option) => (
                <label key={option.value} className="flex min-h-11 gap-3 rounded-xl border border-line px-3 py-2.5 text-sm">
                  <input
                    type="radio"
                    name="access"
                    value={option.value}
                    checked={access === option.value}
                    onChange={() => setAccess(option.value)}
                    className="mt-0.5 size-5 shrink-0 accent-brand-deep"
                  />
                  <span>
                    <span className="font-medium text-ink">{STAFF_ROLE_LABEL[option.value]}</span>
                    <span className="block text-ink-muted">{option.help}</span>
                    {option.approval ? <span className="block text-ink">Needs a second super admin&apos;s approval.</span> : null}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-sm leading-6 text-ink-muted">They have to set up two-step sign-in before anything opens.</p>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink disabled:opacity-60"
            >
              {pending ? "Sending…" : access === "TRIVIUM_OPS" ? "Send invitation" : "Ask for approval"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
