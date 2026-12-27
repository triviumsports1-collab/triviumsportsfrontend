import { NextResponse } from "next/server";
import { parseProblem } from "@/lib/api/problem";
import { actionFetch } from "@/lib/api/server";

export const dynamic = "force-dynamic";

/**
 * Adds the session to the CSV download (`?batchId=`). Spring checks the role and the batch. Keep this
 * path static: the /api/* rewrite in next.config.ts runs before dynamic route handlers.
 */
export async function GET(request: Request) {
  const batchId = new URL(request.url).searchParams.get("batchId") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(batchId)) {
    return NextResponse.json({ detail: "Payout batch not found." }, { status: 404 });
  }
  const response = await actionFetch("payroll.manage", `/api/v1/payout-batches/${batchId}/export.csv`);
  if (!response.ok) {
    const problem = parseProblem(await response.json().catch(() => null));
    return NextResponse.json({ detail: problem?.detail ?? "Could not export this batch." }, { status: response.status });
  }
  return new NextResponse(await response.arrayBuffer(), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="payout-batch-${batchId}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
