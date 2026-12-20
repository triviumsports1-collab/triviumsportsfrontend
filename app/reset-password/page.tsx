import type { Metadata } from "next";
import { AccountPage } from "@/components/saas/account-page";
import { ResetPasswordForm } from "@/components/saas/reset-password-form";

export const metadata: Metadata = {
  title: "Set a new password",
  description: "Set a new password for your account.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page() {
  return (
    <AccountPage title="Set a new password">
      <ResetPasswordForm />
    </AccountPage>
  );
}
