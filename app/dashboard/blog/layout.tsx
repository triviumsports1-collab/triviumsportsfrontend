import type { ReactNode } from "react";
import { requireArea } from "@/lib/api/server";

export default async function BlogLayout({ children }: { children: ReactNode }) {
  await requireArea("blog");
  return children;
}
