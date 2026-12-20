import type { Metadata } from "next";
import { AccountPage } from "@/components/saas/account-page";
import { ForgotPasswordForm } from "@/components/saas/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot your password?",
  description: "Ask for a link to set a new password.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page() {
  return (
    <AccountPage title="Forgot your password?">
      <ForgotPasswordForm />
    </AccountPage>
  );
}
