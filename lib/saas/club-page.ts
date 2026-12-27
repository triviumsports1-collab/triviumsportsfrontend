import { loadJson } from "@/lib/api/server";
import type { Me, Organization } from "@/lib/api/types";
import { opensForClub, type PageRoute } from "@/lib/auth/access";

/** `failed` is the status when the clubs could not be loaded; without it and without a `club` there is none yet. */
export type ClubChoice = { clubs: Organization[]; club: Organization | undefined; failed: number | null };

/** The clubs the person can use this page for, and the one in the address (`?org=`), else the first. */
export async function chooseClub(me: Me, page: PageRoute, wanted: string | string[] | undefined): Promise<ClubChoice> {
  const loaded = await loadJson<Organization[]>("/api/v1/organizations");
  if (!loaded.ok) return { clubs: [], club: undefined, failed: loaded.status };
  const clubs = loaded.data.filter((club) => opensForClub(me, page, club.id));
  return { clubs, club: clubs.find((club) => club.id === wanted) ?? clubs[0], failed: null };
}
