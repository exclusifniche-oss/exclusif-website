import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/features/account/auth-forms";

/** The link in the password email opens here (HawiliERP writes `/reset-password?token=…&email=…`). */
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
