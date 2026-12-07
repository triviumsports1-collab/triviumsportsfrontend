import { notFound } from "next/navigation";
import { LandingPage } from "@/components/marketing/landing-page";
import { optCoachJobsContent } from "@/lib/content/phase1-landings";
import { isRenderable, pageMetadata } from "@/lib/seo";

// SEO strategy P1.2. Draft until signed off: 404 + noindex + out of the sitemap while
// pages.optCoachJobs.status is "draft" (lib/seo.ts). Preview locally with TRIVIUM_DRAFT_PREVIEW=1.
export const metadata = pageMetadata("optCoachJobs");

export default function Page() {
  if (!isRenderable("optCoachJobs")) {
    notFound();
  }
  return (
    <LandingPage
      page="optCoachJobs"
      content={optCoachJobsContent}
      service={{
        serviceType: "Tennis coach placement",
        audience: { type: "PeopleAudience", audienceType: "Tennis coaches on OPT or STEM OPT in the United States" },
      }}
    />
  );
}
