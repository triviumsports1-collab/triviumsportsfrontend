import "server-only";
import { loadJson, type Loaded } from "@/lib/api/server";
import type { PipelineApplicationDetail, PipelineSearch } from "@/lib/api/types";
import { hiringApiPath, type HiringQuery } from "@/lib/saas/hiring";

/** The applicants of a hiring page, and the one that is open. */
export async function loadHiring(
  query: HiringQuery,
  applicationId: string | string[] | undefined,
): Promise<{ result: Loaded<PipelineSearch>; query: HiringQuery; detail: PipelineApplicationDetail | null; openId?: string }> {
  const openId = typeof applicationId === "string" && applicationId ? applicationId : undefined;
  const [first, detail] = await Promise.all([
    loadJson<PipelineSearch>(hiringApiPath(query)),
    openId ? loadJson<PipelineApplicationDetail>(`/api/v1/applications/${encodeURIComponent(openId)}`) : null,
  ]);
  const opened = { detail: detail?.ok ? detail.data : null, openId };
  // A page past the end, for example from an old link: show the last one.
  if (first.ok && query.view === "list" && first.data.content.length === 0 && first.data.totalElements > 0) {
    const last = { ...query, page: Math.ceil(first.data.totalElements / first.data.size) };
    return { result: await loadJson<PipelineSearch>(hiringApiPath(last)), query: last, ...opened };
  }
  return { result: first, query, ...opened };
}
