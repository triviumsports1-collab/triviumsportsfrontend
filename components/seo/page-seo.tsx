import { JsonLd } from "@/components/seo/json-ld";
import { pageGraph, type BreadcrumbItem } from "@/lib/schema";
import { pages, type MarketingRoute } from "@/lib/seo";

/**
 * One JSON-LD @graph per page: Organization, WebSite, WebPage, BreadcrumbList and any
 * page-specific nodes (FAQPage, Service, Person, ItemList, HowTo).
 *
 * Breadcrumb trail (after Home):
 * - `crumbs` when given (nested pages: parent › page — the same items the visible
 *   breadcrumb shows);
 * - otherwise `crumbName` for this page;
 * - neither on the home page.
 */
export function PageSeo({
  page,
  crumbName,
  crumbs,
  extras = [],
  type,
  mainEntity,
  reviewedBy,
}: {
  page: MarketingRoute;
  crumbName?: string;
  crumbs?: { name: string; href: string }[];
  extras?: unknown[];
  type?: string;
  mainEntity?: { "@id": string };
  reviewedBy?: { "@id": string };
}) {
  const seo = pages[page];
  const trail: BreadcrumbItem[] | undefined = crumbs?.length
    ? crumbs.map((crumb) => ({ name: crumb.name, path: crumb.href }))
    : crumbName
      ? [{ name: crumbName, path: seo.path }]
      : undefined;
  return <JsonLd data={pageGraph({ page, crumbs: trail, type, mainEntity, reviewedBy, extras })} />;
}
