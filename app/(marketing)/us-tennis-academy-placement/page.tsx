import { notFound } from "next/navigation";
import { LandingPage } from "@/components/marketing/landing-page";
import { academyPlacementContent } from "@/lib/content/phase1-landings";
import { isRenderable, pageMetadata } from "@/lib/seo";

// SEO strategy P1.4. Draft until signed off: 404 + noindex + out of the sitemap while
// pages.academyPlacement.status is "draft" (lib/seo.ts). Preview locally with TRIVIUM_DRAFT_PREVIEW=1.
export const metadata = pageMetadata("academyPlacement");

export default function Page() {
  if (!isRenderable("academyPlacement")) {
    notFound();
  }
  return (
    <LandingPage
      page="academyPlacement"
      content={academyPlacementContent}
      service={{
        serviceType: "Tennis academy placement",
        audience: { type: "PeopleAudience", audienceType: "International professional tennis players" },
      }}
    />
  );
}
