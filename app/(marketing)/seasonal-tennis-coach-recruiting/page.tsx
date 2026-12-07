import { notFound } from "next/navigation";
import { LandingPage } from "@/components/marketing/landing-page";
import { seasonalRecruitingContent } from "@/lib/content/phase1-landings";
import { isRenderable, pageMetadata } from "@/lib/seo";

// SEO strategy P1.3. Draft until signed off: 404 + noindex + out of the sitemap while
// pages.seasonalRecruiting.status is "draft" (lib/seo.ts). Preview locally with TRIVIUM_DRAFT_PREVIEW=1.
export const metadata = pageMetadata("seasonalRecruiting");

export default function Page() {
  if (!isRenderable("seasonalRecruiting")) {
    notFound();
  }
  return (
    <LandingPage
      page="seasonalRecruiting"
      content={seasonalRecruitingContent}
      service={{
        serviceType: "Seasonal tennis coach recruitment",
        audience: { type: "BusinessAudience", audienceType: "U.S. tennis clubs and resorts with seasonal programs" },
      }}
    />
  );
}
