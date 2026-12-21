import type { Metadata } from "next";
import { SettingsClient } from "@/features/account/settings-client";

export const metadata: Metadata = { title: "Your details", robots: { index: false, follow: false } };

export default function AccountSettingsPage() {
  return <SettingsClient />;
}
