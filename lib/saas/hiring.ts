import type { ApplicationStage, PipelineSearch } from "@/lib/api/types";
import { BOARD_STAGES, PIPELINE_PRESETS, stagesOfPreset, type PresetId } from "@/lib/saas/ats-stages";
import { withQuery } from "@/lib/saas/paging";

/** What the hiring pages are showing. All of it is in the address, so a view can be reloaded and shared. */
export type HiringQuery = {
  view: "board" | "list";
  q: string;
  /** One stage; "" for the stages of `show`. */
  stage: string;
  show: PresetId;
  jobId: string;
  organizationId: string;
  page: number;
};

export type HiringParams = Partial<
  Record<"view" | "q" | "stage" | "show" | "jobId" | "organizationId" | "page" | "applicationId", string | string[]>
>;

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const STAGES: readonly string[] = [...BOARD_STAGES, "WITHDRAWN"];
const PER_STAGE = 20;
const PER_PAGE = 25;

const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");
const id = (value: string | string[] | undefined) => (ID.test(text(value)) ? text(value) : "");

/** Reads the address. Anything the API would refuse is left out instead of breaking the page. */
export function readHiringQuery(params: HiringParams): HiringQuery {
  const stage = text(params.stage).toUpperCase();
  const show = PIPELINE_PRESETS.find((preset) => preset.id === text(params.show))?.id ?? "all";
  const page = Number.parseInt(text(params.page), 10);
  return {
    // The board has no column for withdrawn applicants.
    view: text(params.view) === "list" || stage === "WITHDRAWN" ? "list" : "board",
    q: text(params.q).slice(0, 100),
    stage: STAGES.includes(stage) ? stage : "",
    show: STAGES.includes(stage) ? "all" : show,
    jobId: id(params.jobId),
    organizationId: id(params.organizationId),
    page: page > 1 ? page : 1,
  };
}

/** The page's address for a view, without the parts that are as usual. */
export function hiringHref(path: string, query: HiringQuery, applicationId?: string | null): string {
  return withQuery(path, {
    view: query.view === "list" ? "list" : undefined,
    applicationId: applicationId || undefined,
    q: query.q.trim(),
    stage: query.stage,
    show: query.show === "all" ? undefined : query.show,
    jobId: query.jobId,
    organizationId: query.organizationId,
    page: query.view === "list" && query.page > 1 ? query.page : undefined,
  });
}

/** The stages that are shown: one, those of the chosen group, or all of them. */
export function shownStages(query: Pick<HiringQuery, "stage" | "show">): readonly string[] {
  return query.stage ? [query.stage] : (stagesOfPreset(query.show) ?? STAGES);
}

export function hiringApiPath(query: HiringQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.jobId) params.set("jobId", query.jobId);
  if (query.organizationId) params.set("organizationId", query.organizationId);
  if (query.stage || query.show !== "all") {
    for (const stage of shownStages(query)) params.append("stage", stage);
  }
  if (query.view === "board") {
    params.set("perStage", String(PER_STAGE));
    return `/api/v1/applications/board?${params}`;
  }
  params.set("page", String(query.page - 1));
  params.set("size", String(PER_PAGE));
  return `/api/v1/applications/search?${params}`;
}

/** The answer after somebody was moved, before the server is asked again. */
export function withMoved(result: PipelineSearch, applicationId: string, stage: string): PipelineSearch {
  const row = result.content.find((item) => item.id === applicationId);
  if (!row || row.status === stage) return result;
  const from = row.status as ApplicationStage;
  const to = stage as ApplicationStage;
  return {
    ...result,
    content: result.content.map((item) => (item.id === applicationId ? { ...item, status: stage } : item)),
    stageCounts: {
      ...result.stageCounts,
      [from]: Math.max(0, (result.stageCounts[from] ?? 0) - 1),
      [to]: (result.stageCounts[to] ?? 0) + 1,
    },
  };
}
