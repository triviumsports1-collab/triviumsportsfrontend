import type { MetadataRoute } from "next";
import { isExpired, listAllPublishedJobSlugs } from "@/lib/jobs/public";
import { absoluteUrl, isLive, pages, type MarketingRoute } from "@/lib/seo";
import { jobsBoardPublic } from "@/lib/site";

const priorityByPath: Record<string, number> = {
  "/": 1,
  "/coaching-after-college": 0.95,
  "/jobs": 0.92,
  "/tennis-coaching-jobs-usa": 0.9,
  "/coaches": 0.9,
  "/clubs": 0.85,
  "/hire-international-tennis-coaches": 0.85,
  "/opt-tennis-coach-jobs": 0.85,
  "/seasonal-tennis-coach-recruiting": 0.8,
  "/us-tennis-academy-placement": 0.8,
  "/players": 0.8,
  "/guides": 0.7,
  "/club-tennis-professional-jobs": 0.75,
  "/high-performance-tennis-coach-jobs": 0.75,
  "/junior-development-tennis-coach-jobs": 0.75,
  "/assistant-tennis-director-jobs": 0.75,
  "/tennis-coaching-jobs-usa/arizona": 0.7,
  "/how-it-works": 0.75,
  "/faq": 0.7,
  "/about": 0.6,
  "/contact": 0.6,
  // Conversion page, not a ranking page (SEO strategy §1.2).
  "/get-started": 0.3,
  "/privacy": 0.3,
};

const weekly = new Set(["/", "/coaching-after-college", "/jobs"]);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const marketing: MetadataRoute.Sitemap = (Object.keys(pages) as MarketingRoute[])
    // Drafts (unsigned Phase 1 pages) and the held /jobs board never enter the sitemap.
    .filter((key) => isLive(key))
    .filter((key) => jobsBoardPublic || key !== "jobsBoard")
    .map((key) => {
      const page = pages[key];
      return {
        url: absoluteUrl(page.path),
        // Real per-page content date (lib/seo.ts), not one hard-coded date for every URL.
        lastModified: new Date(page.updated),
        changeFrequency: weekly.has(page.path) ? "weekly" : "monthly",
        priority: priorityByPath[page.path] ?? 0.5,
      };
    });

  const jobs = jobsBoardPublic ? (await listAllPublishedJobSlugs()).filter((job) => !isExpired(job)) : [];
  const jobEntries: MetadataRoute.Sitemap = jobs.map((job) => ({
    url: absoluteUrl(`/jobs/${job.slug}`),
    lastModified: job.publishedAt ? new Date(job.publishedAt) : new Date(pages.jobsBoard.updated),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...marketing, ...jobEntries];
}
