import { redirect } from "next/navigation";
import { requirePage } from "@/lib/api/server";
import { pageMetadata } from "@/lib/auth/access";

export const metadata = pageMetadata("/dashboard/admin");

export default async function AdminIndexPage() {
  await requirePage("/dashboard/admin");
  redirect("/dashboard/admin/forms");
}
