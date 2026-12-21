import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/features/account/auth-forms";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <SignInForm />
    </Suspense>
  );
}
