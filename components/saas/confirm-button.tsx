"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { InviteLinkCard } from "@/components/saas/invite-link-card";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { InvitationLink } from "@/lib/api/types";
import {
  changeInvitationAction,
  removePersonAction,
  verifyClubAction,
  type InvitationResult,
} from "@/lib/saas/invitation-actions";

const outline =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-line bg-white px-4 text-sm font-medium text-ink hover:border-brand disabled:opacity-60";

/** A button that asks once before it acts. When the answer carries an invite link, the dialog shows it once. */
function ConfirmButton({
  label,
  about,
  title,
  body,
  action,
}: {
  label: string;
  /** Says which row the button belongs to, for people who cannot see the row. */
  about: string;
  title: string;
  body: string;
  action: () => Promise<InvitationResult>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [issued, setIssued] = useState<InvitationLink | null>(null);
  function close() {
    setOpen(false);
    setIssued(null);
  }
  return (
    <>
      <button
        type="button"
        className={outline}
        aria-label={`${label}: ${about}`}
        onClick={() => {
          setDetail(null);
          setOpen(true);
        }}
      >
        {label}
      </button>
      {open ? (
        <Modal eyebrow={about} title={issued ? (issued.inviteUrl ? "New invite link" : title) : title} onClose={close}>
          {issued ? (
            <InviteLinkCard link={issued} onDone={close} />
          ) : (
          <>
          <p className="mt-2 text-sm leading-6 text-ink-muted">{body}</p>
          <div className="mt-3">
            <ProblemAlert detail={detail} />
          </div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" autoFocus className={outline} onClick={close}>
              Go back
            </button>
            <button
              type="button"
              disabled={pending}
              className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-semibold text-ink disabled:opacity-60"
              onClick={async () => {
                setPending(true);
                const result = await action().catch((): InvitationResult => ({ ok: false }));
                setPending(false);
                if (result.ok) {
                  router.refresh();
                  if (result.link) {
                    setIssued(result.link);
                  } else {
                    setOpen(false);
                  }
                } else {
                  setDetail(result.detail ?? "That did not go through. Try again.");
                }
              }}
            >
              {pending ? "Saving…" : label}
            </button>
          </div>
          </>
          )}
        </Modal>
      ) : null}
    </>
  );
}

export function ApproveStaffButton({ id, email, role, invitedBy }: { id: string; email: string; role: string; invitedBy: string }) {
  return (
    <ConfirmButton
      label="Approve"
      about={email}
      title={`Approve a ${role.toLowerCase()} account?`}
      body={`${invitedBy} asked for this. Approve only if you know who uses this address, and that it is a different person from the other finance and admin accounts. The invitation is emailed at once, and you see its link once to share it yourself.`}
      action={() => changeInvitationAction(id, "approve", "staff")}
    />
  );
}

export function CancelInvitationButton({ id, email, from }: { id: string; email: string; from: string }) {
  return (
    <ConfirmButton
      label="Revoke"
      about={email}
      title="Revoke this invitation?"
      body="Its link stops working at once, wherever it was shared. You can invite them again later."
      action={() => changeInvitationAction(id, "revoke", from)}
    />
  );
}

export function RemovePersonButton({ organizationId, userId, email }: { organizationId: string; userId: string; email: string }) {
  return (
    <ConfirmButton
      label="Remove"
      about={email}
      title="Remove this person?"
      body="They lose access to this club at once, and any invitation they sent stops working. Their past approvals stay on record."
      action={() => removePersonAction(organizationId, userId)}
    />
  );
}

export function VerifyClubButton({ organizationId, name }: { organizationId: string; name: string }) {
  return (
    <ConfirmButton
      label="Mark as verified"
      about={name}
      title="Mark this club as verified?"
      body="Do this once you have checked that the club is real and that its administrator speaks for it. Its administrators can then invite their own colleagues."
      action={() => verifyClubAction(organizationId)}
    />
  );
}

/** A new link replaces the old one, which stops working at once. The new link is shown once. */
export function RegenerateLinkButton({ id, email, from }: { id: string; email: string; from: string }) {
  return (
    <ConfirmButton
      label="Regenerate link"
      about={email}
      title="Regenerate the invite link?"
      body="The current link stops working at once, including any copy already shared. A new link is made, the full expiry starts again, and it is emailed again if email is on."
      action={() => changeInvitationAction(id, "resend", from)}
    />
  );
}
