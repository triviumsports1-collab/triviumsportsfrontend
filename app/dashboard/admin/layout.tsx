import type { ReactNode } from "react";
import { requireArea } from "@/lib/api/server";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireArea("admin");
  return children;
}
