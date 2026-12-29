import type { PublicForm as PublicFormSlug } from "@/lib/forms/questions";

export type AudiencePath = "coach" | "player" | "club";

export const intakeSlugs: Record<AudiencePath, PublicFormSlug> = {
  coach: "coach-intake",
  player: "player-intake",
  club: "club-intake",
};

export function isAudiencePath(value: unknown): value is AudiencePath {
  return typeof value === "string" && Object.hasOwn(intakeSlugs, value);
}
