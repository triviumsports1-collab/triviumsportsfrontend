import { NextResponse, type NextRequest } from "next/server";
import { cookieSecureFromUrl } from "@/lib/auth/cookies";
import { fetchPreview, PREVIEW_COOKIE, PREVIEW_PATH } from "@/lib/blog/preview";

/** Browsers drop cookies over 4 KB, and real tokens are far shorter. */
const MAX_TOKEN = 2_000;

/** Opens a signed preview link. The page checks the token again on every view. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const status =
    !token || token.length > MAX_TOKEN
      ? 401
      : await fetchPreview(token).then(
          (answer) => answer.status,
          () => 503,
        );
  if (status === 404) {
    return new NextResponse(null, { status: 404 });
  }
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: PREVIEW_PATH, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
  const ended = status === 401;
  response.cookies.set(PREVIEW_COOKIE, ended ? "" : token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecureFromUrl(request.url),
    path: PREVIEW_PATH,
    maxAge: ended ? 0 : 60 * 60,
  });
  return response;
}
