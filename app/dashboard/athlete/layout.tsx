import type { ReactNode } from "react";
import { requireArea } from "@/lib/api/server";

export default async function AthleteLayout({ children }: { children: ReactNode }) {
  await requireArea("athlete");
  return children;
}
