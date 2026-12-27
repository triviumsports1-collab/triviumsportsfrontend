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
    <DashboardPage title={`Compliance records · ${records.coachName || "Coach"}`} wide>
      <p className="max-w-3xl text-sm leading-6 text-ink-muted">
        Records decide the readiness checks when placing this coach. A check set to block stops a placement until a
        verified record is on file. When a record expires while the coach is placed, they get 14 days&apos; grace,
        then new shifts and clock-ins are held. Records are never edited: a correction or renewal is a new record.
        Clubs and coaches never see these records or files.
      </p>
      <ReadinessRecordsPanel records={records} />
    </DashboardPage>
  );
}
