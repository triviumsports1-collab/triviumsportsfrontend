import { notFound } from "next/navigation";
import { LandingPage } from "@/components/marketing/landing-page";
import { rolePages } from "@/lib/content/programmatic";
import { occupationJsonLd } from "@/lib/schema";
import { isRenderable, pageMetadata } from "@/lib/seo";

// SEO strategy P3.1 (role page). Draft until it passes the publish gate in
// lib/content/programmatic.ts and pages.roleClubPro.status is "live". No JobPosting: this
// page describes a role type, not an opening.
export const metadata = pageMetadata("roleClubPro");

const role = rolePages.find((item) => item.key === "roleClubPro")!;

export default function Page() {
  if (!isRenderable("roleClubPro")) {
    notFound();
  }
  return (
    <LandingPage
      page="roleClubPro"
      content={role.content}
      schemaExtras={[occupationJsonLd({ page: "roleClubPro", ...role.occupation })]}
      related={role.related}
    />
  );
}
