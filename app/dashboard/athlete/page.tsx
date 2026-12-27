import Link from "next/link";
import { DashboardPage } from "@/components/saas/dashboard-page";
import { EmptyState } from "@/components/saas/empty-state";
import { requirePage } from "@/lib/api/server";
import { pageMetadata } from "@/lib/auth/access";
import { routes } from "@/lib/site";
import { outlineButton } from "@/lib/ui-classes";

export const metadata = pageMetadata("/dashboard/athlete");

export default async function AthleteHomePage() {
  const me = await requirePage("/dashboard/athlete");
  return (
    <DashboardPage title="Home" description={`Your player account, signed in as ${me.email}.`}>
      <EmptyState
        title="Nothing for you to do here yet"
        body="Your account is ready. There are no player tools in the dashboard yet, so there is nothing to fill in. If you have a question, write to us."
        action={
          <Link href={routes.contact} className={outlineButton}>
            Contact us
          </Link>
        }
      />
    </DashboardPage>
  );
}
