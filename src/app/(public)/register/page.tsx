import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUpForm } from "@/features/account/auth-forms";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: false } };

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <SignUpForm />
    </Suspense>
  );
}
