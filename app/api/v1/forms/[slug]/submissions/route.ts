import type { NextRequest } from "next/server";
import { forwardPublicPost } from "@/lib/api/public-post";

/** Sends a public form (coach, club, player, contact). Spring checks the answers and stores them encrypted. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return forwardPublicPost(request, `/api/v1/forms/${encodeURIComponent(slug)}/submissions`);
}
