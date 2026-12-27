import { NextResponse } from "next/server";
import { parseProblem } from "@/lib/api/problem";
import { actionFetch } from "@/lib/api/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const response = await actionFetch("hiring.export", "/api/v1/ops/hiring/export");
  if (!response.ok) {
    const problem = parseProblem(await response.json().catch(() => null));
    return NextResponse.json({ detail: problem?.detail ?? "Could not export the hiring pipeline." }, { status: response.status });
  }
  const bytes = await response.arrayBuffer();
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.ms-excel",
      "Content-Disposition": 'attachment; filename="trivium-hiring.xls"',
      "Cache-Control": "no-store",
    },
  });
}
