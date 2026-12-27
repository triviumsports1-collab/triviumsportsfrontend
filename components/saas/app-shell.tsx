"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import type { CommandPalette } from "@/components/saas/command-palette";
import { ToastProvider } from "@/components/saas/toast";
import type { DetailPage, MenuGroup, MenuItem } from "@/lib/auth/access";
import { SIDEBAR_COOKIE } from "@/lib/auth/cookies";
import { findTrail, type Crumb } from "@/lib/auth/trail";
import { commandsOf, type Command } from "@/lib/saas/commands";
import { mayLeave } from "@/lib/saas/unsaved";

/** Above this many entries the menu folds into its groups, with only the current one open. */
const LONG_MENU = 24;
const ACCOUNT_MENU = "account-menu";
const iconButton =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-canvas hover:text-ink";

export type AppShellProps = {
  email: string;
  /** "Operations", "Coach", or the club's name. */
  who: string;
  menu: MenuGroup[];
  details: DetailPage[];
  security: boolean;
  /** Whether this person last left the desktop sidebar closed. From a cookie, so the page does not jump. */
  sidebarClosed: boolean;
  notice?: ReactNode;
  children: ReactNode;
};

/** The frame around every signed-in page: menu, breadcrumb and account menu. What is in the menu is decided on the server. */
export function AppShell({ email, who, menu, details, security, sidebarClosed, notice, children }: AppShellProps) {
  const pathname = usePathname();
  const query = useSearchParams();
  const { current, crumbs } = findTrail(menu, details, pathname, query.get("audience"));
  const club = query.get("org");
  const [closed, setClosed] = useState(sidebarClosed);
  const drawer = useRef<HTMLDialogElement>(null);

  function toggleSidebar() {
    const next = !closed;
    setClosed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "closed" : "open"}; path=/dashboard; max-age=31536000; samesite=lax`;
  }

  return (
    <ToastProvider>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh bg-canvas">
        <aside
          id="sidebar"
          aria-label="Sidebar"
          className={`sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-white ${closed ? "" : "lg:flex"}`}
        >
          <Brand who={who} />
          <Menu menu={menu} current={current} club={club} />
        </aside>
        <dialog
          ref={drawer}
          aria-label="Menu"
          onClick={(event) => {
            // The dialog itself is only hit outside the panel that fills it.
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
          className="m-0 h-dvh max-h-none w-[min(20rem,85vw)] max-w-none border-r border-line bg-white p-0 text-ink backdrop:bg-ink/45"
        >
          <div className="flex h-full flex-col">
            <div className="flex items-start justify-between pr-2">
              <Brand who={who} />
              <button type="button" className={`${iconButton} mt-2`} aria-label="Close menu" onClick={() => drawer.current?.close()}>
                <Icon path="M6 6l12 12M18 6L6 18" />
              </button>
            </div>
            <Menu menu={menu} current={current} club={club} onChoose={() => drawer.current?.close()} />
          </div>
        </dialog>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-white px-2 sm:px-4">
            <button
              type="button"
              className={`${iconButton} lg:hidden`}
              aria-label="Open menu"
              aria-haspopup="dialog"
              onClick={() => drawer.current?.showModal()}
            >
              <Icon path="M4 7h16M4 12h16M4 17h16" />
            </button>
            <button
              type="button"
              className={`${iconButton} max-lg:hidden`}
              aria-label="Sidebar"
              aria-controls="sidebar"
              aria-expanded={!closed}
              onClick={toggleSidebar}
            >
              <Icon path="M4 5h16v14H4zM10 5v14" />
            </button>
            <Breadcrumb crumbs={crumbs} club={club} />
            {menu.length > 0 ? <PageSearch commands={commandsOf(menu, details, security)} club={club} /> : null}
            <AccountMenu email={email} who={who} security={security} />
          </header>
          {notice}
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}

function Brand({ who }: { who: string }) {
  return (
    <div className="min-w-0 px-5 py-3">
      <a href="/dashboard" className="text-sm font-semibold tracking-tight text-ink">
        Trivium Sports
      </a>
      <p className="truncate text-xs text-ink-muted">{who}</p>
    </div>
  );
}

/** Someone with several clubs stays in the one they chose. The pages check the choice again. */
function inClub(href: string, club: string | null): string {
  return club && href.startsWith("/dashboard/club") ? `${href}?org=${encodeURIComponent(club)}` : href;
}

type MenuProps = { menu: MenuGroup[]; current: string | null; club: string | null; onChoose?: () => void };

function Menu({ menu, current, club, onChoose }: MenuProps) {
  const long = menu.reduce((sum, group) => sum + group.items.length, 0) > LONG_MENU;
  return (
    <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6">
      {menu.map((group, index) => {
        const here = group.items.some((item) => item.href === current);
        const list = (
          <ul aria-label={group.label ?? undefined} className="grid gap-0.5">
            {group.items.map((item) => (
              <li key={item.href}>
                <Entry item={{ ...item, href: inClub(item.href, club) }} active={item.href === current} onChoose={onChoose} />
              </li>
            ))}
          </ul>
        );
        if (!group.label) return <div key={index} className="pt-1">{list}</div>;
        if (!long) {
          return (
            <div key={group.label}>
              <p aria-hidden="true" className="px-3 pb-1 pt-4 text-xs font-semibold text-ink-muted">
                {group.label}
              </p>
              {list}
            </div>
          );
        }
        return (
          // The key opens the group again when the person arrives in it, and leaves the others as they set them.
          <details key={`${group.label}-${here}`} open={here} className="group pt-1">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg px-3 text-xs font-semibold text-ink-muted hover:bg-canvas hover:text-ink md:pointer-fine:min-h-9">
              {group.label}
              <span aria-hidden="true" className="transition-transform group-open:rotate-90 motion-reduce:transition-none">
                ›
              </span>
            </summary>
            {list}
          </details>
        );
      })}
    </nav>
  );
}

function Entry({ item, active, onChoose }: { item: MenuItem; active: boolean; onChoose?: () => void }) {
  const props = {
    href: item.href,
    onClick: onChoose,
    "aria-current": active ? ("page" as const) : undefined,
    className: `flex min-h-11 items-center rounded-lg px-3 text-sm md:pointer-fine:min-h-9 ${
      active ? "bg-brand/20 font-semibold text-ink" : "font-medium text-ink-muted hover:bg-canvas hover:text-ink"
    }`,
  };
  return item.fullLoad ? <a {...props}>{item.label}</a> : <Link {...props}>{item.label}</Link>;
}

function Breadcrumb({ crumbs, club }: { crumbs: Crumb[]; club: string | null }) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
      <ol className="flex min-w-0 items-center gap-2 text-sm text-ink-muted">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={crumb.label} className={`flex min-w-0 items-center gap-2 ${last ? "" : "max-sm:hidden"}`}>
              {index > 0 ? (
                <span aria-hidden="true" className="max-sm:hidden">
                  /
                </span>
              ) : null}
              {crumb.href ? (
                <Link href={inClub(crumb.href, club)} className="truncate underline-offset-4 hover:text-ink hover:underline">
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className={`truncate ${last ? "font-medium text-ink" : ""}`}>
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const never = () => () => undefined;
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** The button and the shortcut (Ctrl+K, or Command+K on a Mac) that open the page search. */
function PageSearch({ commands, club }: { commands: Command[]; club: string | null }) {
  const router = useRouter();
  const [Palette, setPalette] = useState<ComponentType<React.ComponentProps<typeof CommandPalette>> | null>(null);
  const [open, setOpen] = useState(false);
  const mac = useSyncExternalStore(never, isMac, () => false);

  function show() {
    // Loaded now, so pages stay as light as they were. Without a connection nothing opens and the menu still works.
    void import("@/components/saas/command-palette")
      .then((module) => {
        setPalette(() => module.CommandPalette);
        setOpen(true);
      })
      .catch(() => undefined);
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      // Not on top of a question that waits for an answer.
      if (!document.querySelector("dialog[open]")) show();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function choose(command: Command) {
    setOpen(false);
    if (!mayLeave()) return;
    const href = inClub(command.href, club);
    if (command.fullLoad) window.location.assign(href);
    else router.push(href);
  }

  return (
    <>
      <button
        type="button"
        aria-label="Find a page"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={show}
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl text-sm text-ink-muted hover:bg-canvas hover:text-ink md:border md:border-line md:px-3"
      >
        <Icon path="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4 4" />
        <span className="max-md:hidden">Find a page</span>
        <kbd className="rounded border border-line bg-canvas px-1.5 font-sans text-xs max-md:hidden">{mac ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      {open && Palette ? <Palette commands={commands} onChoose={choose} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function AccountMenu({ email, who, security }: { email: string; who: string; security: boolean }) {
  const router = useRouter();
  const panel = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);

  async function signOut() {
    setLeaving(true);
    await fetch("/api/session/logout", { method: "POST" }).catch(() => null);
    router.push("/login");
    router.refresh();
  }

  const row = "flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-ink hover:bg-canvas disabled:opacity-60";
  return (
    <>
      <button
        type="button"
        popoverTarget={ACCOUNT_MENU}
        aria-label="Your account"
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-canvas"
      >
        <span aria-hidden="true" className="inline-flex size-8 items-center justify-center rounded-full bg-brand/20 text-sm font-semibold uppercase text-ink">
          {email.charAt(0)}
        </span>
      </button>
      <div
        ref={panel}
        id={ACCOUNT_MENU}
        popover="auto"
        role="group"
        aria-label="Your account"
        className="inset-auto right-3 top-14 m-0 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-line bg-white p-2 text-ink shadow-lg"
      >
        <div className="border-b border-line px-3 pb-3 pt-2">
          <p className="break-words text-sm font-medium">{email}</p>
          <p className="text-xs text-ink-muted">{who}</p>
        </div>
        <div className="pt-2">
          {security ? (
            <Link href="/dashboard/security" className={row} onClick={() => panel.current?.hidePopover()}>
              Security
            </Link>
          ) : null}
          <button type="button" disabled={leaving} className={row} onClick={() => void signOut()}>
            {leaving ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>
    </>
  );
}

function Icon({ path }: { path: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}
