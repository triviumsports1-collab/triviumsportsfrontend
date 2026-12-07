import { notFound } from "next/navigation";
import { LandingPage } from "@/components/marketing/landing-page";
import { rolePages } from "@/lib/content/programmatic";
import { occupationJsonLd } from "@/lib/schema";
import { isRenderable, pageMetadata } from "@/lib/seo";

// SEO strategy P3.2 (role page). Draft until it passes the publish gate in
// lib/content/programmatic.ts and pages.roleHighPerformance.status is "live". No JobPosting: this
// page describes a role type, not an opening.
export const metadata = pageMetadata("roleHighPerformance");

const role = rolePages.find((item) => item.key === "roleHighPerformance")!;

export default function Page() {
  if (!isRenderable("roleHighPerformance")) {
    notFound();
  }
  return (
    <LandingPage
      page="roleHighPerformance"
      content={role.content}
      schemaExtras={[occupationJsonLd({ page: "roleHighPerformance", ...role.occupation })]}
      related={role.related}
    />
  );
}
