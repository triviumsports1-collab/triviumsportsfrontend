import { FilterLinks } from "@/components/saas/filter-links";
import type { Organization } from "@/lib/api/types";
import { withQuery } from "@/lib/saas/paging";

/** Choose a club. Shown only to people who can use the page for more than one. The menu keeps the choice. */
export function ClubSwitcher({ clubs, current, path }: { clubs: Organization[]; current: string; path: string }) {
  if (clubs.length < 2) return null;
  return (
    <FilterLinks
      label="Choose club"
      prefix="Club"
      links={clubs.map((club) => ({ href: withQuery(path, { org: club.id }), label: club.name, active: club.id === current }))}
    />
  );
}
