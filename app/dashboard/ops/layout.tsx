import type { ReactNode } from "react";
import { requireArea } from "@/lib/api/server";

export default async function OpsLayout({ children }: { children: ReactNode }) {
  await requireArea("ops");
  return children;
}
