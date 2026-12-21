import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/features/account/auth-forms";

export const metadata: Metadata = { title: "Forgot your password?", robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
