import type { NextRequest } from "next/server";
import { forwardPost, notFound } from "@/lib/blog/forward";
import { isSlug } from "@/lib/blog/public-paths";

/** A reader's comment, with the post's slug in the body. The API keeps it hidden until a moderator approves it. */
export async function POST(request: NextRequest) {
  const sent: unknown = await request.json().catch(() => null);
  if (typeof sent !== "object" || sent === null || JSON.stringify(sent).length > 16_384) {
    return notFound();
  }
  const { slug, ...comment } = sent as Record<string, unknown>;
  if (typeof slug !== "string" || !isSlug(slug)) {
    return notFound();
  }
  return forwardPost(request, `/blog/posts/${slug}/comments`, comment);
}
