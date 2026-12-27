import type { NextRequest } from "next/server";
import { forwardPublicPost } from "@/lib/api/public-post";

/** Asks Spring for a signed address for the applicant's resume. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return forwardPublicPost(request, `/api/v1/jobs/${encodeURIComponent(slug)}/apply/uploads`, { signedIn: true });
}
