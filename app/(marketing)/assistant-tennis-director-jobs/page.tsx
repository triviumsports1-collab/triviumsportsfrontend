import { notFound } from "next/navigation";
import { LandingPage } from "@/components/marketing/landing-page";
import { rolePages } from "@/lib/content/programmatic";
import { occupationJsonLd } from "@/lib/schema";
import { isRenderable, pageMetadata } from "@/lib/seo";

// SEO strategy P3.4 (role page). Draft until it passes the publish gate in
// lib/content/programmatic.ts and pages.roleAssistantDirector.status is "live". No JobPosting: this
// page describes a role type, not an opening.
export const metadata = pageMetadata("roleAssistantDirector");

const role = rolePages.find((item) => item.key === "roleAssistantDirector")!;

export default function Page() {
  if (!isRenderable("roleAssistantDirector")) {
    notFound();
  }
  return (
    <LandingPage
      page="roleAssistantDirector"
      content={role.content}
      schemaExtras={[occupationJsonLd({ page: "roleAssistantDirector", ...role.occupation })]}
      related={role.related}
    />
  );
}
