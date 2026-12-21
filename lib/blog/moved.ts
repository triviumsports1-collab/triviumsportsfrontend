import { resolveSpringBase } from "@/lib/api/spring-base";
import type { RedirectList } from "@/lib/blog/types";

const KEEP_MS = 60_000;
const RETRY_MS = 10_000;

let list: RedirectList = { redirects: {}, gone: [] };
let checkAgainAt = 0;
let loading: Promise<void> | null = null;

async function load(): Promise<void> {
  try {
    const response = await fetch(`${resolveSpringBase()}/api/v1/blog/redirects`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2_000),
    });
    if (!response.ok) {
      throw new Error(String(response.status));
    }
    list = (await response.json()) as RedirectList;
    checkAgainAt = Date.now() + KEEP_MS;
  } catch {
    // The old list stays in use. Without one, the page itself still redirects (lib/blog/public.ts).
    checkAgainAt = Date.now() + RETRY_MS;
  } finally {
    loading = null;
  }
}

/** Where an old blog address leads: a new path, "gone", or null if nothing is known about it. */
export async function movedTo(pathname: string): Promise<string | "gone" | null> {
  if (Date.now() >= checkAgainAt) {
    loading ??= load();
    await loading;
  }
  return lookUp(list, pathname);
}

export function lookUp({ redirects, gone }: RedirectList, pathname: string): string | "gone" | null {
  const path = pathname.replace(/\/+$/, "");
  // Only to another blog address on this site, never to "//elsewhere" or a full address, whatever the list says.
  if (Object.hasOwn(redirects, path) && /^\/blog\/[a-z0-9/-]+$/.test(redirects[path])) {
    return redirects[path];
  }
  return gone.includes(path) ? "gone" : null;
}
