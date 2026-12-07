import { notFound } from "next/navigation";
import { LandingPage } from "@/components/marketing/landing-page";
import { hireInternationalContent } from "@/lib/content/phase1-landings";
import { isRenderable, pageMetadata } from "@/lib/seo";

// SEO strategy P1.1. Draft until signed off: 404 + noindex + out of the sitemap while
// pages.hireInternational.status is "draft" (lib/seo.ts). Preview locally with TRIVIUM_DRAFT_PREVIEW=1.
export const metadata = pageMetadata("hireInternational");

export default function Page() {
  if (!isRenderable("hireInternational")) {
    notFound();
  }
  return (
    <LandingPage
      page="hireInternational"
      content={hireInternationalContent}
      service={{
        serviceType: "Tennis coach recruitment",
        audience: { type: "BusinessAudience", audienceType: "U.S. tennis clubs and academies" },
      }}
    />
  );
}
