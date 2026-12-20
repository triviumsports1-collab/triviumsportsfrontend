import "server-only";
import { resolveSpringBase } from "@/lib/api/spring-base";

/** Holds the signed link token, so it is not in the address while the preview is open. */
export const PREVIEW_COOKIE = "ts_blog_preview";
export const PREVIEW_PATH = "/blog/preview";

/** The API checks the token on every view: 401 for an old link, 404 while the blog is switched off. */
export function fetchPreview(token: string): Promise<Response> {
  return fetch(`${resolveSpringBase()}/api/v1/blog/preview`, {
    headers: { "X-Preview-Token": token },
    cache: "no-store",
  });
}
