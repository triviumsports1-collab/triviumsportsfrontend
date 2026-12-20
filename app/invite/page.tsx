import type { Metadata } from "next";
import { AcceptInvitationForm } from "@/components/saas/accept-invitation-form";
import { AccountPage } from "@/components/saas/account-page";

export const metadata: Metadata = {
  title: "Your invitation",
  description: "Accept your invitation and choose a password.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page() {
  return (
    <AccountPage title="Your invitation">
      <AcceptInvitationForm />
    </AccountPage>
  );
}
