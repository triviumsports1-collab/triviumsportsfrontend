import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { LoadError } from "@/components/saas/load-error";
import { ReadinessRecordsPanel } from "@/components/saas/readiness-records-panel";
import { readJson, requirePage, springFetch } from "@/lib/api/server";
import type { CoachReadinessRecords } from "@/lib/api/types";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/ops/coaches/[id]/records");

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;

/** A coach's compliance records for the readiness checks (Trivium placement staff only; never shown to clubs). */
export default async function CoachRecordsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const me = await requirePage("/dashboard/ops/coaches/[id]/records");
  if (me.features?.readinessRecords !== true) {
    return (
      <DashboardPage title="Compliance records">
        <EmptyState title="Not switched on yet" body="Compliance records come with the readiness checks." />
      </DashboardPage>
    );
  }
  const response = await springFetch(`/api/v1/coaches/${id}/readiness-records`);
  if (response.status === 404) notFound();
  if (!response.ok) {
    return (
      <DashboardPage title="Compliance records">
        <LoadError what="the records" status={response.status} />
      </DashboardPage>
    );
  }
  const records = await readJson<CoachReadinessRecords>(response);
  return (
    <DashboardPage
      title={`${records.coachName || "Coach"}: compliance records`}
      description="These records decide the readiness checks for placing this coach. Clubs and coaches never see them."
      wide
    >
      <ul className="max-w-3xl list-disc space-y-1 pl-5 text-sm leading-6 text-ink-muted">
        <li>A check that is required to place blocks a placement until a verified record is on file.</li>
        <li>If a record expires while the coach is placed, new shifts and clock-ins are held after 14 days.</li>
        <li>Records are never edited: a correction or renewal is a new record.</li>
      </ul>
      <ReadinessRecordsPanel records={records} />
    </DashboardPage>
  );
}
