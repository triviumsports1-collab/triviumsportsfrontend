import { redirect } from "next/navigation";
import { requirePage } from "@/lib/api/server";

export default async function OpsPlayersPage() {
  await requirePage("/dashboard/ops/players");
  redirect("/dashboard/ops/leads?audience=PLAYER");
}
