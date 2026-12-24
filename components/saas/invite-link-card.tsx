"use client";

import { useId, useRef, useState } from "react";
import type { InvitationLink } from "@/lib/api/types";
import { expiryText, mailtoHref, roleLabel, whatsappHref } from "@/lib/saas/invite-message";

const outline =
  "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full border border-line bg-white px-4 text-sm font-medium text-ink hover:border-brand";

const EMAIL_STATUS = {
  SENT: { text: "Invitation email sent.", tone: "border-brand bg-brand/10 text-ink" },
  DISABLED: { text: "Email sending is off — share this link manually.", tone: "border-amber-300 bg-amber-50 text-amber-900" },
  FAILED: { text: "Email could not be sent — share this link manually.", tone: "border-red-200 bg-red-50 text-red-800" },
} as const;

/**
 * Shown once, straight after an invitation is made, approved or its link regenerated. The link is not stored
 * anywhere it could be read back, so this is the only time it can be copied.
 */
export function InviteLinkCard({ link, onDone }: { link: InvitationLink; onDone: () => void }) {
  const inputId = useId();
  const hintId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState<"yes" | "select" | null>(null);
  const recipient = link.name ? `${link.name} (${link.email ?? ""})` : (link.email ?? "");
  const role = roleLabel(link.access);

  if (!link.inviteUrl) {
    return (
      <div className="mt-4 space-y-4">
        <p role="status" className="break-words rounded-xl border border-line bg-canvas px-3 py-3 text-sm text-ink">
          Nothing was sent to {link.email} yet. Another super admin has to approve it first; they have been emailed.
          The link appears for whoever approves it.
        </p>
        <Done onDone={onDone} autoFocus />
      </div>
    );
  }

  const invite = {
    url: link.inviteUrl,
    organizationName: link.organizationName,
    name: link.name,
    expiresAt: new Date(link.expiresAt),
  };
  const emailStatus = link.emailStatus ? EMAIL_STATUS[link.emailStatus] : null;

  async function copy() {
    const field = input.current;
    try {
      await navigator.clipboard.writeText(invite.url);
      setCopied("yes");
    } catch {
      // No clipboard access (old browser, or not allowed): select it so they can copy it themselves.
      field?.focus();
      field?.select();
      setCopied("select");
    }
  }

  return (
    <div className="mt-4 space-y-4">
      {emailStatus ? (
        <p role="status" className={`rounded-xl border px-3 py-2.5 text-sm font-medium ${emailStatus.tone}`}>
          {emailStatus.text}
        </p>
      ) : null}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-ink-muted">For</dt>
        <dd className="min-w-0 break-words font-medium text-ink">{recipient}</dd>
        <dt className="text-ink-muted">Role</dt>
        <dd className="text-ink">{link.organizationName ? `${role} · ${link.organizationName}` : role}</dd>
      </dl>
      <div>
        <label htmlFor={inputId} className="block text-sm font-medium text-ink">
          Invite link
        </label>
        <input
          id={inputId}
          ref={input}
          readOnly
          value={invite.url}
          onFocus={(event) => event.currentTarget.select()}
          aria-describedby={hintId}
          spellCheck={false}
          className="mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line bg-canvas px-3 font-mono text-sm text-ink"
        />
        <p className="mt-1 text-sm text-ink-muted">{expiryText(invite.expiresAt)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          autoFocus
          onClick={() => void copy()}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-4 text-sm font-semibold text-ink"
        >
          {copied === "yes" ? "Copied!" : "Copy link"}
        </button>
        <a
          href={whatsappHref(invite)}
          target="_blank"
          rel="noopener noreferrer"
          className={outline}
          aria-label="Share on WhatsApp (opens in a new tab)"
        >
          Share on WhatsApp
        </a>
        <a href={mailtoHref(link.email, invite)} className={outline}>
          Open in email
        </a>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied === "yes" ? "Link copied" : copied === "select" ? "Link selected. Copy it with your keyboard or menu." : ""}
      </p>
      {copied === "select" ? (
        <p className="text-sm text-ink">Copying is blocked here. The link is selected: press Ctrl+C (⌘C on a Mac) or use your menu.</p>
      ) : null}
      <p id={hintId} className="rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm leading-6 text-ink">
        For security, this link is only shown once. Copy it now, or use &lsquo;Regenerate link&rsquo; later if you need a
        new one.
      </p>
      <Done onDone={onDone} />
    </div>
  );
}

function Done({ onDone, autoFocus = false }: { onDone: () => void; autoFocus?: boolean }) {
  return (
    <div className="flex justify-end">
      <button
        type="button"
        autoFocus={autoFocus}
        onClick={onDone}
        className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold text-ink"
      >
        Done
      </button>
    </div>
  );
}
