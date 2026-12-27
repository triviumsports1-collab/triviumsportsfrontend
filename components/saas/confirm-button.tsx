"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/saas/confirm-dialog";
import { InviteLinkCard } from "@/components/saas/invite-link-card";
import { Modal } from "@/components/saas/modal";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import type { InvitationLink } from "@/lib/api/types";
import {
  changeInvitationAction,
  removePersonAction,
  verifyClubAction,
  type InvitationResult,
} from "@/lib/saas/invitation-actions";
import { outlineButton } from "@/lib/ui-classes";

/** A button that asks once before it acts. When the answer carries an invite link, a dialog shows it once. */
function ConfirmButton({
  label,
  about,
  title,
  body,
  done,
  action,
}: {
  label: string;
  /** Says which row the button belongs to, for people who cannot see the row. */
  about: string;
  title: string;
  body: string;
  /** Shown once it worked, when there is no link to show. */
  done: string;
  action: () => Promise<InvitationResult>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [issued, setIssued] = useState<InvitationLink | null>(null);

  async function run() {
    const result = await action().catch((): InvitationResult => ({ ok: false }));
    if (!result.ok) return <ProblemAlert detail={result.detail ?? "That did not go through. Try again."} />;
    setOpen(false);
    if (result.link) {
      setIssued(result.link);
    } else {
      toast(done);
    }
    router.refresh();
    return null;
  }

  return (
    <>
      <button type="button" className={outlineButton} aria-label={`${label}: ${about}`} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open ? (
        <ConfirmDialog eyebrow={about} title={title} confirm={label} run={run} onClose={() => setOpen(false)}>
          <p>{body}</p>
        </ConfirmDialog>
      ) : null}
      {issued ? (
        <Modal eyebrow={about} title={issued.inviteUrl ? "New invite link" : title} onClose={() => setIssued(null)}>
          <InviteLinkCard link={issued} onDone={() => setIssued(null)} />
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
      done="Invitation approved and sent."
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
      done="Invitation revoked."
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
      done="Person removed from the club."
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
      done="Club marked as verified."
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
      done="New link made."
      action={() => changeInvitationAction(id, "resend", from)}
    />
  );
}
