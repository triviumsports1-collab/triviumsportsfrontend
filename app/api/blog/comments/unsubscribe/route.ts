import type { NextRequest } from "next/server";
import { forwardPost } from "@/lib/blog/forward";

/** The stop-emails link from a comment email. */
export async function POST(request: NextRequest) {
  return forwardPost(request, "/blog/comments/unsubscribe");
}
