"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { InviteLinkCard } from "@/components/saas/invite-link-card";
import { Modal } from "@/components/saas/modal";
import { PlacementTermsFields, readPlacementTerms } from "@/components/saas/placement-terms-fields";
import { ProblemAlert } from "@/components/saas/problem-alert";
import type { InvitationAccess, InvitationLink, RoleOption } from "@/lib/api/types";
import { createClubAction, inviteAction } from "@/lib/saas/invitation-actions";

const field = "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink";
const labelClass = "block text-sm font-medium text-ink";
const NEW_CLUB = "new";

const ACCESS: { value: InvitationAccess; label: string; help: string }[] = [
  { value: "ADMIN", label: "Administrator", help: "Approves hours, plans shifts, sees invoices and invites colleagues." },
  { value: "STAFF", label: "Staff", help: "Can look at the club's coaches and shifts. Cannot approve hours or see invoices." },
  { value: "BILLING", label: "Billing", help: "Sees the club's invoices. Cannot approve hours or invite people." },
];

type Props = {
  label: string;
  kind: "coach" | "club";
  /** Filled in from a lead, an application or the directory. */
  email?: string;
  name?: string;
  leadId?: string;
  applicationId?: string;
  /** Trivium chooses from these, or sets up a new club. */
  clubs?: { id: string; name: string }[];
  newClub?: { name: string; city: string; state: string };
  /** A club administrator inviting into their own club. */
  ownClub?: { id: string; name: string };
  primary?: boolean;
  /** Trivium placement staff, workflow on: offer a placement that is made when the coach accepts. */
  placement?: { clubs: { id: string; name: string }[]; roles: RoleOption[]; cardRates?: boolean };
};

export function InviteButton(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold text-ink ${
          props.primary ? "bg-brand" : "border border-line bg-white hover:border-brand"
        }`}
      >
        {props.label}
      </button>
      {open ? <InviteDialog {...props} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function InviteDialog({
  kind,
  email = "",
  name = "",
  leadId,
  applicationId,
  clubs = [],
  newClub,
  ownClub,
  placement,
  onClose,
}: Props & { onClose: () => void }) {
  const [withDefault, setWithDefault] = useState(false);
  const router = useRouter();
  const [club, setClub] = useState(newClub ? NEW_CLUB : "");
  // Kept so that trying again after a refused email does not set the club up twice.
  const [createdClub, setCreatedClub] = useState<{ id: string; name: string } | null>(null);
  const [access, setAccess] = useState<InvitationAccess>("ADMIN");
  const [pending, setPending] = useState(false);
  const [issued, setIssued] = useState<InvitationLink | null>(null);
  const [problem, setProblem] = useState<{ detail?: string; fieldErrors?: Record<string, string> } | null>(null);
  const coach = kind === "coach";
  const settingUp = !coach && !ownClub && club === NEW_CLUB && !createdClub;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    setPending(true);
    setProblem(null);
    try {
      let organizationId = ownClub?.id ?? createdClub?.id ?? club;
      if (settingUp) {
        const made = await createClubAction({
          name: text("clubName"),
          city: text("clubCity") || undefined,
          state: text("clubState") || undefined,
          leadId,
        });
        if (!made.ok || !made.id) {
          setProblem(made);
          return;
        }
        organizationId = made.id;
        setCreatedClub({ id: made.id, name: text("clubName") });
      }
      const result = await inviteAction({
        access: coach ? "COACH" : access,
        email: text("email"),
        name: text("name") || undefined,
        organizationId: coach ? undefined : organizationId,
        leadId,
        applicationId,
        asClub: Boolean(ownClub),
        placementDefault: coach && placement && withDefault ? readPlacementTerms(data) : undefined,
      });
      if (!result.ok) {
        setProblem(result);
        return;
      }
      if (result.link) {
        setIssued(result.link);
      }
      router.refresh();
    } catch {
      setProblem({ detail: "That did not go through. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      eyebrow="Invitation"
      title={issued ? "Invitation created" : coach ? "Invite a coach" : "Invite to a club"}
      onClose={onClose}
    >
      {issued ? (
        <InviteLinkCard link={issued} onDone={onClose} />
      ) : (
        <form onSubmit={(event) => void onSubmit(event)} className="mt-4 space-y-4">
          <ProblemAlert detail={problem?.detail} fieldErrors={problem?.fieldErrors} />
          {coach ? (
            <p className="text-sm leading-6 text-ink-muted">
              They choose a password and confirm their name.{" "}
              {placement
                ? "You can choose their club now: the placement is made as soon as they accept."
                : "After that you can place them with a club."}
            </p>
          ) : null}
          {ownClub || createdClub ? (
            <p className="text-sm text-ink-muted">
              Club: <span className="font-medium text-ink">{(ownClub ?? createdClub)?.name}</span>
            </p>
          ) : null}
          {!coach && !ownClub && !createdClub ? (
            <label className={labelClass}>
              Club
              <select required value={club} onChange={(event) => setClub(event.target.value)} className={field}>
                <option value="">Select a club</option>
                <option value={NEW_CLUB}>New club…</option>
                {clubs.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {settingUp ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={`${labelClass} sm:col-span-2`}>
                Club name
                <input name="clubName" required maxLength={255} defaultValue={newClub?.name} className={field} />
              </label>
              <label className={labelClass}>
                City (optional)
                <input name="clubCity" maxLength={128} defaultValue={newClub?.city} className={field} />
              </label>
              <label className={labelClass}>
                State (optional)
                <input name="clubState" maxLength={128} defaultValue={newClub?.state} className={field} />
              </label>
            </div>
          ) : null}
          <label className={labelClass}>
            Email
            <input
              name="email"
              type="email"
              required
              maxLength={255}
              autoComplete="off"
              autoCapitalize="none"
              defaultValue={email}
              className={field}
            />
          </label>
          <label className={labelClass}>
            Name (optional)
            <input name="name" maxLength={128} autoComplete="off" defaultValue={name} className={field} />
          </label>
          {coach && placement ? (
            <div className="space-y-3 rounded-2xl border border-line p-3">
              <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={withDefault}
                  onChange={(event) => setWithDefault(event.target.checked)}
                  className="size-5 accent-brand-deep"
                />
                Place them with a club when they accept
              </label>
              {withDefault ? <PlacementTermsFields clubs={placement.clubs} roles={placement.roles} cardRates={placement.cardRates} /> : null}
            </div>
          ) : null}
          {coach ? null : (
            <fieldset>
              <legend className={labelClass}>What they can do</legend>
              <div className="mt-1 space-y-2">
                {ACCESS.map((option) => (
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
                      <span className="font-medium text-ink">{option.label}</span>
                      <span className="block text-ink-muted">{option.help}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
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
              {pending ? "Sending…" : "Send invitation"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
