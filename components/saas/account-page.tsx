import type { ReactNode } from "react";
import { routes } from "@/lib/site";

/** Shell shared by the pages people open from an account email. */
export function AccountPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center px-4 py-16">
      <a href={routes.home} className="inline-flex min-h-11 items-center self-start text-sm font-medium text-ink-muted">
        ← Trivium Sports
      </a>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-ink">{title}</h1>
      <div className="mt-6">{children}</div>
    </main>
  );
}
