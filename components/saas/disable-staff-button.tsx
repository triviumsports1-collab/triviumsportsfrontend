"use client";

import { ReasonAction } from "@/components/saas/decide";
import { disableStaffAccountAction } from "@/lib/saas/invitation-actions";

export function DisableStaffButton({ id, email, superAdmin }: { id: string; email: string; superAdmin: boolean }) {
  return (
    <ReasonAction
      label="Disable account"
      about={email}
      title="Disable this account?"
      question="Reason"
      help="Kept in the audit log. It is not in any email."
      done="Account disabled."
      run={async (reason) => {
        const result = await disableStaffAccountAction(id, reason);
        return { ok: result.ok, detail: Object.values(result.fieldErrors ?? {})[0] ?? result.detail };
      }}
    >
      <div className="space-y-2">
        <p>
          They are signed out everywhere at once and cannot sign in again. Staff invitations they asked for or approved are
          cancelled. Their past work stays on record, and they get an email.
        </p>
        {superAdmin ? (
          <p>If you are then the only super admin, you cannot add finance or admin accounts on your own.</p>
        ) : null}
        <p className="font-medium text-ink">There is no button to turn it back on. A developer has to do that.</p>
      </div>
    </ReasonAction>
  );
}
