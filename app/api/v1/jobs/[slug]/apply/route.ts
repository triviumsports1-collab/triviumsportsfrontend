import type { NextRequest } from "next/server";
import { forwardPublicPost } from "@/lib/api/public-post";

/** Sends a job application. With a session, Spring files it under that person's account. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return forwardPublicPost(request, `/api/v1/jobs/${encodeURIComponent(slug)}/apply`, { signedIn: true });
}
