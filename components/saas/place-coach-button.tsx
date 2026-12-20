"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { AssignPlacementDialog } from "@/components/saas/assign-placement-dialog";
import type { Organization } from "@/lib/api/types";

/** Places a coach who already has an account, without an application. */
export function PlaceCoachButton({ coachId, name, organizations }: { coachId: string; name: string; organizations: Organization[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Place with a club: ${name}`}
        className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-brand"
      >
        Place with a club
      </button>
      <AssignPlacementDialog
        open={open}
        candidate={{ id: coachId, applicantUserId: coachId, displayName: name }}
        organizations={organizations}
        onClose={close}
        onAssigned={() => {
          setOpen(false);
          router.push("/dashboard/ops/placements");
        }}
      />
    </>
  );
}
