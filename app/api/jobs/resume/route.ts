import { NextResponse, type NextRequest } from "next/server";
import { publicProblem, sendToApi, unreachable } from "@/lib/api/public-post";
import { SITE_UPLOAD_BYTES } from "@/lib/jobs/resume";

const SIGNED = ["op", "expires", "ct", "sig"];

/** Passes an applicant's resume on. Spring checks the signature, the kind of file and its size, and encrypts it. */
export async function PUT(request: NextRequest) {
  const given = request.nextUrl.searchParams;
  const id = given.get("id") ?? "";
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    return publicProblem(404, "Not Found", "This upload does not exist.", "not-found");
  }
  if (Number(request.headers.get("Content-Length") ?? 0) > SITE_UPLOAD_BYTES) {
    return tooLarge();
  }
  const file = await request.arrayBuffer();
  if (file.byteLength > SITE_UPLOAD_BYTES) {
    return tooLarge();
  }
  const query = new URLSearchParams();
  for (const name of SIGNED) {
    const value = given.get(name);
    if (value !== null) {
      query.set(name, value);
    }
  }
  const upstream = await sendToApi(request, `/api/v1/vault/objects/${id}?${query}`, {
    method: "PUT",
    headers: { "Content-Type": request.headers.get("Content-Type") ?? "application/octet-stream" },
    body: file,
  });
  if (!upstream) {
    return unreachable();
  }
  if (upstream.ok) {
    return new NextResponse(null, { status: 204 });
  }
  const payload: unknown = await upstream.json().catch(() => null);
  return NextResponse.json(payload, { status: upstream.status });
}

function tooLarge() {
  return publicProblem(413, "Too large", "This file is too large to send this way.", "too-large");
}
