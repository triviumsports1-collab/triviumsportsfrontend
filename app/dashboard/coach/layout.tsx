import type { ReactNode } from "react";
import { requireArea } from "@/lib/api/server";

export default async function CoachLayout({ children }: { children: ReactNode }) {
  await requireArea("coach");
  return children;
}
