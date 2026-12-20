import type { Metadata } from "next";
import { AccountPage } from "@/components/saas/account-page";
import { ConfirmEmailForm } from "@/components/saas/confirm-email-form";

export const metadata: Metadata = {
  title: "Confirm your email",
  description: "Confirm the email address for your account.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page() {
  return (
    <AccountPage title="Confirm your email">
      <ConfirmEmailForm />
    </AccountPage>
  );
}
