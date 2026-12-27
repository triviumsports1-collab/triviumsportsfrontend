import { redirect } from "next/navigation";
import { requirePage } from "@/lib/api/server";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/ops/players");

export default async function OpsPlayersPage() {
  await requirePage("/dashboard/ops/players");
  redirect("/dashboard/ops/leads?audience=PLAYER");
}
