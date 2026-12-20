import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

/** The only tags blog and gallery pages use (CacheTags.java). */
const TAG = /^(blog:(list|posts|(post|category|tag|author|comments):[a-z0-9-]{1,120})|gallery)$/;

function allowed(header: string | null): boolean {
  const secret = process.env.BLOG_REVALIDATE_SECRET ?? "";
  if (secret.length < 32) {
    return false;
  }
  const given = Buffer.from(header ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** The API calls this after something public changed (RevalidationQueue.java), and again until it gets a 200. */
export async function POST(request: NextRequest) {
  if (!allowed(request.headers.get("authorization"))) {
    return NextResponse.json({ title: "Unauthorized", status: 401 }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { tags?: unknown } | null;
  const tags = Array.isArray(body?.tags) ? body.tags : [];
  if (tags.length === 0 || !tags.every((tag): tag is string => typeof tag === "string" && TAG.test(tag))) {
    return NextResponse.json({ title: "Unknown tags", status: 422 }, { status: 422 });
  }
  // At once, so a removed post is never shown again.
  tags.forEach((tag) => revalidateTag(tag, { expire: 0 }));
  return NextResponse.json({ refreshed: tags.length });
}
