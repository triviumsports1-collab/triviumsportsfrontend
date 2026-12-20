import { NextResponse } from "next/server";
import { PREVIEW_COOKIE, PREVIEW_PATH } from "@/lib/blog/preview";

export function POST() {
  const response = new NextResponse(null, { status: 303, headers: { Location: "/dashboard/blog" } });
  response.cookies.set(PREVIEW_COOKIE, "", { path: PREVIEW_PATH, maxAge: 0 });
  return response;
}
