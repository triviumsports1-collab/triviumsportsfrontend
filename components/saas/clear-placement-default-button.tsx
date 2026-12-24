"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { clearPlacementDefaultAction } from "@/lib/saas/placement-actions";

/** Removes the placement an invitation would make on accept. The invitation itself stays open. */
export function ClearPlacementDefaultButton({ invitationId }: { invitationId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          const result = await clearPlacementDefaultAction(invitationId);
          setPending(false);
          if (!result.ok) {
            setError(result.detail ?? "Could not remove it");
            return;
          }
          router.refresh();
        }}
        className="min-h-11 rounded-full border border-line px-4 text-sm font-medium disabled:opacity-60"
      >
        {pending ? "Removing…" : "Remove placement"}
      </button>
      {error ? <span role="alert" className="text-sm text-red-800">{error}</span> : null}
    </span>
  );
}
