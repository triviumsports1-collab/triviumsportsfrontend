import type { PublicForm as PublicFormSlug } from "@/lib/forms/questions";

export type AudiencePath = "coach" | "player" | "club";

export const intakeSlugs: Record<AudiencePath, PublicFormSlug> = {
  coach: "coach-intake",
  player: "player-intake",
  club: "club-intake",
};
