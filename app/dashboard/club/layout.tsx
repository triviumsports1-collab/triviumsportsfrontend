import type { ReactNode } from "react";
import { requireArea } from "@/lib/api/server";

export default async function ClubLayout({ children }: { children: ReactNode }) {
  await requireArea("club");
  return children;
}
