import { redirect } from "next/navigation";
import { requirePage } from "@/lib/api/server";

export default async function AdminIndexPage() {
  await requirePage("/dashboard/admin");
  redirect("/dashboard/admin/forms");
}
