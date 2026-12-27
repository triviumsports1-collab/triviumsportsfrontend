"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { AssignPlacementDialog } from "@/components/saas/assign-placement-dialog";
import { AtsCandidateDrawer } from "@/components/saas/ats-candidate-drawer";
import { DataTable } from "@/components/saas/data-table";
import { EmptyState } from "@/components/saas/empty-state";
import { Pager } from "@/components/saas/pager";
import { ProblemAlert } from "@/components/saas/problem-alert";
import { useToast } from "@/components/saas/toast";
import type { Organization, PipelineApplication, PipelineApplicationDetail, PipelineSearch } from "@/lib/api/types";
import { loadPipelineApplicationAction, updateApplicationStageAction } from "@/lib/saas/actions";
import {
  BOARD_STAGES,
  PIPELINE_PRESETS,
  columnTone,
  formatDay,
  initials,
  stageLabel,
  stagePillClass,
  type BoardStage,
} from "@/lib/saas/ats-stages";
import { hiringHref, shownStages, withMoved, type HiringQuery } from "@/lib/saas/hiring";
import { serverSlice } from "@/lib/saas/paging";
import { textLink } from "@/lib/ui-classes";

const control = "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-base sm:text-sm";
const TYPING_PAUSE_MS = 350;

/** The hiring board and list. The filters live in the address and the API answers them, for every applicant. */
export function AtsWorkspace({
  result,
  query,
  initialDetail,
  organizations,
  selectedId,
  path,
  showPlacement,
  canInvite = false,
  toolbar,
}: {
  result: PipelineSearch;
  query: HiringQuery;
  initialDetail: PipelineApplicationDetail | null;
  organizations: Organization[];
  selectedId?: string;
  path: string;
  showPlacement: boolean;
  canInvite?: boolean;
  toolbar?: ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [loading, startLoading] = useTransition();
  const [shown, setShown] = useState(result);
  const [detail, setDetail] = useState<PipelineApplicationDetail | null>(initialDetail);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [detailText, setDetailText] = useState<string | null>(null);
  const [boardText, setBoardText] = useState<string | null>(null);
  const [typed, setTyped] = useState(query.q);
  const [assignOpen, setAssignOpen] = useState(false);
  const typing = useRef<ReturnType<typeof setTimeout> | null>(null);
  // New data from the server replaces what is on screen.
  const [given, setGiven] = useState({ result, initialDetail });
  if (given.result !== result || given.initialDetail !== initialDetail) {
    setGiven({ result, initialDetail });
    if (given.result !== result) setShown(result);
    if (given.initialDetail !== initialDetail) setDetail(initialDetail);
  }

  useEffect(
    () => () => {
      if (typing.current) clearTimeout(typing.current);
    },
    [],
  );

  /** Another view starts on its first page, and keeps what is typed but not searched yet. */
  function show(next: Partial<HiringQuery>) {
    if (typing.current) clearTimeout(typing.current);
    const address = hiringHref(path, { ...query, q: typed, page: 1, ...next }, selectedId);
    startLoading(() => router.replace(address, { scroll: false }));
  }

  function search(value: string) {
    setTyped(value);
    if (typing.current) clearTimeout(typing.current);
    typing.current = setTimeout(() => show({ q: value }), TYPING_PAUSE_MS);
  }

  async function openCard(id: string) {
    setLoadingId(id);
    setDetailText(null);
    router.replace(hiringHref(path, query, id), { scroll: false });
    const answer = await loadPipelineApplicationAction(id);
    setLoadingId(null);
    if (!answer.ok || !answer.detail) {
      setDetail(null);
      setDetailText(answer.problem?.detail ?? "Could not load this applicant");
      return;
    }
    setDetail(answer.detail);
  }

  function closeDrawer() {
    setDetail(null);
    setDetailText(null);
    router.replace(hiringHref(path, query), { scroll: false });
  }

  async function moveTo(id: string, stage: string, previous: string) {
    if (stage === previous) {
      return;
    }
    setBoardText(null);
    const name = shown.content.find((row) => row.id === id)?.displayName || detail?.displayName || "Applicant";
    setShown((current) => withMoved(current, id, stage));
    const answer = await updateApplicationStageAction(id, stage);
    if (!answer.ok) {
      setShown((current) => withMoved(current, id, previous));
      setBoardText(`${name} is still in ${stageLabel(previous)}. ${answer.problem?.detail ?? "The stage could not be changed."}`);
      return;
    }
    toast(`${name} moved to ${stageLabel(stage)}.`);
    let nextDetail = detail;
    if (detail?.id === id || (showPlacement && (stage === "HIRED" || stage === "OFFER"))) {
      const refreshed = await loadPipelineApplicationAction(id);
      if (refreshed.ok && refreshed.detail) {
        nextDetail = refreshed.detail;
        setDetail(refreshed.detail);
      }
    }
    if (showPlacement && (stage === "HIRED" || stage === "OFFER") && nextDetail?.applicantUserId) {
      setAssignOpen(true);
    }
    router.refresh();
  }

  const stages = shownStages(query);
  const count = (stage: string) => shown.stageCounts[stage as BoardStage] ?? 0;
  const total = stages.reduce((sum, stage) => sum + count(stage), 0);
  const narrowed = Boolean(query.q || query.stage || query.jobId || query.organizationId) || query.show !== "all";
  const jobs = shown.jobs.filter((job) => !query.organizationId || job.organizationId === query.organizationId);
  const clubNames = new Map(organizations.map((club) => [club.id, club.name]));
  const listOf = (stage: string) => hiringHref(path, { ...query, view: "list", stage, show: "all", page: 1 });
  const assignTarget = detail ?? shown.content.find((row) => row.id === selectedId) ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm text-ink-muted">
            {loading ? "Looking…" : `${total} ${total === 1 ? "applicant" : "applicants"}${narrowed ? " match" + (total === 1 ? "es" : "") : ""}`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {toolbar}
            <div role="group" aria-label="Show as" className="inline-flex rounded-full border border-line bg-canvas p-1 text-sm">
              {(["board", "list"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  aria-pressed={query.view === view}
                  className={`inline-flex min-h-11 items-center rounded-full px-4 font-medium ${
                    query.view === view ? "bg-brand text-ink" : "text-ink-muted"
                  }`}
                  onClick={() => show({ view, stage: view === "board" && query.stage === "WITHDRAWN" ? "" : query.stage })}
                >
                  {view === "board" ? "Board" : "List"}
                </button>
              ))}
            </div>
          </div>
        </div>
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Applicants per stage">
          {BOARD_STAGES.map((stage, index) => {
            const active = query.stage === stage;
            return (
              <li key={stage} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => show({ stage: active ? "" : stage, show: "all" })}
                  className={`h-full min-w-[7.5rem] rounded-2xl border px-3 py-3 text-left ${
                    active ? "border-brand bg-brand/15" : "border-line bg-canvas hover:border-brand"
                  }`}
                >
                  <span className="block text-xs font-medium text-ink-muted">
                    {index + 1}. {stageLabel(stage)}
                  </span>
                  <span className="mt-1 block text-xl font-semibold tabular-nums text-ink">{count(stage)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div role="group" aria-label="Which applicants" className="flex flex-wrap gap-2">
          {PIPELINE_PRESETS.map((preset) => {
            const active = query.show === preset.id && !query.stage;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm ${
                  active ? "border-brand bg-brand/20 font-semibold" : "border-line bg-white font-medium hover:border-brand"
                }`}
                onClick={() => show({ show: preset.id, stage: "" })}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-medium">
            Search
            <input
              type="search"
              value={typed}
              maxLength={100}
              onChange={(event) => search(event.target.value)}
              placeholder="Name, email, job or club"
              className={control}
            />
          </label>
          <label className="text-sm font-medium">
            Job
            <select value={query.jobId} onChange={(event) => show({ jobId: event.target.value })} className={control}>
              <option value="">All jobs</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {organizations.length > 1 && clubNames.has(job.organizationId)
                    ? `${job.title} · ${clubNames.get(job.organizationId)}`
                    : job.title}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Club
            <select
              value={query.organizationId}
              onChange={(event) => show({ organizationId: event.target.value, jobId: "" })}
              className={control}
            >
              <option value="">All clubs</option>
              {organizations.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <ProblemAlert detail={boardText} />
      <div aria-busy={loading} className={loading ? "opacity-60" : undefined}>
        {query.view === "list" ? (
          <div className="grid gap-4">
            <ListView rows={shown.content} narrowed={narrowed} selectedId={selectedId} onOpen={(id) => void openCard(id)} onMove={moveTo} />
            <Pager slice={serverSlice(shown)} label="Pages of applicants" href={(page) => hiringHref(path, { ...query, page })} />
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-3">
            {BOARD_STAGES.filter((stage) => stages.includes(stage)).map((stage) => (
              <KanbanColumn
                key={stage}
                stage={stage}
                count={count(stage)}
                cards={shown.content.filter((row) => row.status === stage)}
                listHref={listOf(stage)}
                selectedId={selectedId}
                onOpen={(id) => void openCard(id)}
                onDrop={(id, previous) => void moveTo(id, stage, previous)}
              />
            ))}
          </div>
        )}
      </div>
      {query.view === "board" && stages.includes("WITHDRAWN") && count("WITHDRAWN") > 0 ? (
        <p className="text-sm text-ink-muted">
          The board leaves out {count("WITHDRAWN")} withdrawn.{" "}
          <Link href={listOf("WITHDRAWN")} className={textLink}>
            Show them in the list
          </Link>
        </p>
      ) : null}
      {selectedId || detail || detailText ? (
        <AtsCandidateDrawer
          loading={loadingId !== null}
          detail={detail}
          organizations={organizations}
          showPlacement={showPlacement}
          canInvite={canInvite}
          busy={busy}
          setBusy={setBusy}
          detailText={detailText}
          setDetailText={setDetailText}
          onClose={closeDrawer}
          onMoved={(id, stage, previous) => void moveTo(id, stage, previous)}
          onAssign={() => setAssignOpen(true)}
          onRefresh={async (id) => {
            const refreshed = await loadPipelineApplicationAction(id);
            if (refreshed.ok && refreshed.detail) {
              setDetail(refreshed.detail);
            }
            router.refresh();
          }}
        />
      ) : null}
      {showPlacement ? (
        <AssignPlacementDialog
          open={assignOpen}
          candidate={assignTarget}
          organizations={organizations}
          onClose={() => setAssignOpen(false)}
          onAssigned={() => {
            setAssignOpen(false);
            setBoardText(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function KanbanColumn({
  stage,
  count,
  cards,
  listHref,
  selectedId,
  onOpen,
  onDrop,
}: {
  stage: BoardStage;
  count: number;
  cards: PipelineApplication[];
  /** The list with everybody in this stage: the column holds only the newest. */
  listHref: string;
  selectedId?: string;
  onOpen: (id: string) => void;
  onDrop: (id: string, previous: string) => void;
}) {
  const [over, setOver] = useState(false);
  const index = BOARD_STAGES.indexOf(stage) + 1;
  return (
    <section
      className={`flex w-[17.5rem] shrink-0 flex-col rounded-2xl border border-line border-t-4 bg-canvas ${columnTone(stage)} ${
        over ? "ring-2 ring-brand ring-offset-2" : ""
      }`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const payload = event.dataTransfer.getData("text/plain");
        const [id, previous] = payload.split("|");
        if (id && previous) {
          onDrop(id, previous);
        }
      }}
    >
      <header className="flex items-start justify-between gap-2 px-3 py-3">
        <div>
          <p className="text-xs font-medium text-ink-muted">Stage {index}</p>
          <h2 className="text-sm font-semibold text-ink">{stageLabel(stage)}</h2>
        </div>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs tabular-nums text-ink-muted">{count}</span>
      </header>
      <div className="flex max-h-[68vh] flex-col gap-2 overflow-y-auto p-2">
        {cards.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-3 py-8 text-center text-xs text-ink-muted">
            Nobody here. Drag an applicant in, or open one to change their stage.
          </p>
        ) : null}
        {cards.map((card) => (
          <article
            key={card.id}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.setData("text/plain", `${card.id}|${card.status}`);
              event.dataTransfer.effectAllowed = "move";
            }}
            className={`cursor-grab rounded-2xl border bg-white p-3 shadow-sm transition ${
              selectedId === card.id ? "border-brand shadow-md" : "border-line"
            }`}
          >
            <button type="button" className="w-full text-left" onClick={() => onOpen(card.id)}>
              <div className="flex items-start gap-2">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-xs font-semibold">
                  {initials(card.displayName)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{card.displayName || "Applicant"}</p>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">{card.jobTitle}</p>
                  <p className="truncate text-xs text-ink-muted">{card.organizationName}</p>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-ink-muted">
                <span>{formatDay(card.createdAt)}</span>
                {card.averageScore != null ? (
                  <span className="tabular-nums font-medium text-ink">★ {card.averageScore.toFixed(1)}</span>
                ) : (
                  <span>Unscored</span>
                )}
              </div>
            </button>
          </article>
        ))}
        {count > cards.length ? (
          <Link href={listHref} className={`inline-flex min-h-11 items-center justify-center text-sm ${textLink}`}>
            Show all {count}
          </Link>
        ) : null}
      </div>
    </section>
  );
}

function ListView({
  rows,
  narrowed,
  selectedId,
  onOpen,
  onMove,
}: {
  rows: PipelineApplication[];
  narrowed: boolean;
  selectedId?: string;
  onOpen: (id: string) => void;
  onMove: (id: string, stage: string, previous: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title={narrowed ? "No applicants match" : "No applicants yet"}
        body={narrowed ? "Try another search, or fewer filters." : "People who apply for published jobs appear here."}
      />
    );
  }
  return (
    <DataTable
      label="Applicants"
      columns={[{ label: "Applicant" }, { label: "Job" }, { label: "Club" }, { label: "Applied" }, { label: "Score", right: true }, { label: "Stage" }]}
    >
          {rows.map((row) => (
            <tr
              key={row.id}
              className={`border-b border-line last:border-0 ${selectedId === row.id ? "bg-brand/10" : "hover:bg-canvas"}`}
            >
              <td className="px-4 py-3">
                <button type="button" className="flex min-h-11 items-center gap-3 text-left" onClick={() => onOpen(row.id)}>
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-xs font-semibold">
                    {initials(row.displayName)}
                  </span>
                  <span>
                    <span className="block font-medium text-ink">{row.displayName || "Applicant"}</span>
                    <span className="block text-xs text-ink-muted">{row.email ?? "—"}</span>
                  </span>
                </button>
              </td>
              <td className="px-4 py-3">{row.jobTitle}</td>
              <td className="px-4 py-3 text-ink-muted">{row.organizationName}</td>
              <td className="px-4 py-3 text-ink-muted">{formatDay(row.createdAt)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{row.averageScore != null ? row.averageScore.toFixed(1) : "—"}</td>
              <td className="px-4 py-3">
                <label className="sr-only" htmlFor={`stage-${row.id}`}>
                  Stage for {row.displayName || "applicant"}
                </label>
                <select
                  id={`stage-${row.id}`}
                  className={`min-h-11 rounded-full border border-line bg-white px-3 ${stagePillClass(row.status)}`}
                  value={row.status}
                  onChange={(event) => onMove(row.id, event.target.value, row.status)}
                >
                  {BOARD_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {stageLabel(stage)}
                    </option>
                  ))}
                  {row.status === "WITHDRAWN" ? <option value="WITHDRAWN">Withdrawn</option> : null}
                </select>
              </td>
            </tr>
          ))}
        </DataTable>
  );
}
