import { readJson, springFetch } from "@/lib/api/server";
import type { Me, Organization, RoleOption } from "@/lib/api/types";
import { canUsePlacementWorkflow } from "@/lib/auth/access";

/**
 * Clubs and roles for placement forms (invite default, bulk), for Trivium placement staff with the workflow on.
 * Undefined otherwise, so the forms are not offered at all.
 */
export async function placementPickers(
  me: Me,
  organizations: Organization[],
): Promise<{ clubs: { id: string; name: string }[]; roles: RoleOption[]; cardRates: boolean } | undefined> {
  if (!canUsePlacementWorkflow(me)) {
    return undefined;
  }
  const rolesRes = await springFetch("/api/v1/lookups/placement-roles");
  const roles = rolesRes.ok ? await readJson<RoleOption[]>(rolesRes) : [];
  return {
    clubs: organizations.map(({ id, name }) => ({ id, name })),
    roles,
    cardRates: me.features?.rateCards === true,
  };
}
