import { notFound } from "next/navigation";
import { JobBoard } from "@/components/marketing/job-board";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { PageSeo } from "@/components/seo/page-seo";
import { JOB_BOARD_PAGE_SIZE, listPublishedJobs } from "@/lib/jobs/public";
import type { Metadata } from "next";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { jobsBoardPublic, routes } from "@/lib/site";

export const dynamic = "force-dynamic";

type BoardParams = { page?: string; q?: string; state?: string; roleType?: string };

/**
 * SEO strategy §1.2 / task 19 (applies once jobsBoardPublic is true):
 * - ?page=N is self-canonical, so listings on deeper pages stay discoverable;
 * - filtered views (q, state, roleType) are noindex,follow: crawlable links, not indexed.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<BoardParams>;
}): Promise<Metadata> {
  if (!jobsBoardPublic) {
    return { title: "Page not found", robots: { index: false, follow: false } };
  }
  const params = await searchParams;
  const base = pageMetadata("jobsBoard");
  const page = parsePage(params.page);
  const filtered = Boolean(params.q?.trim() || params.state?.trim() || params.roleType?.trim());
  const canonical = absoluteUrl(page > 1 ? `${routes.jobsBoard}?page=${page}` : routes.jobsBoard);
  return {
    ...base,
    alternates: { canonical },
    robots: filtered ? { index: false, follow: true } : base.robots,
  };
}

function parsePage(raw: string | undefined): number {
  const value = Number(raw ?? "1");
  if (!Number.isFinite(value) || value < 1) {
    return 1;
  }
  return Math.floor(value);
}

export default async function JobsIndexPage({
  searchParams,
}: {
  searchParams: Promise<BoardParams>;
}) {
  if (!jobsBoardPublic) {
    notFound();
  }
  const params = await searchParams;
  const page = parsePage(params.page);
  const q = (params.q ?? "").trim();
  const state = (params.state ?? "").trim().toUpperCase();
  const roleType = (params.roleType ?? "").trim();
  const listing = await listPublishedJobs({
    page: page - 1,
    size: JOB_BOARD_PAGE_SIZE,
    q,
    state,
    roleType,
  });
  const size = listing.size || JOB_BOARD_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(listing.totalElements / size) || 1);
  return (
    <main>
      {/* Strategy §1.4: /jobs targets "open tennis coaching roles" and links up to the hub. */}
      <PageSeo
        page="jobsBoard"
        crumbs={[
          { name: "Tennis coaching jobs USA", href: routes.jobs },
          { name: "Jobs", href: routes.jobsBoard },
        ]}
      />
      <PageHero
        crumbs={[
          { name: "Tennis coaching jobs USA", href: routes.jobs },
          { name: "Jobs", href: routes.jobsBoard },
        ]}
        kicker="Jobs"
        title="Open tennis coaching roles at U.S. clubs."
        lede="Newest listings first. Each card is an open tennis role at a U.S. club or academy."
      />
      <Section>
        <JobBoard
          jobs={listing.content}
          total={listing.totalElements}
          page={page}
          totalPages={totalPages}
          q={q}
          state={state}
          roleType={roleType}
        />
      </Section>
    </main>
  );
}
