"use client";

import { createContext, useContext, type PropsWithChildren } from "react";
import { SITE } from "@/constants/site";
import type { ResolvedSettings } from "@/services/content/content.service";
import type { SettingsSocialLink } from "@/types/content";

/**
 * The store's own content (brand, contacts, hero, policies, tax), loaded once
 * on the server by the (public) layout and handed down here. Pages read it
 * with useSiteSettings() — never hardcode a phone number or an email.
 */
type SettingsContextValue = ResolvedSettings & {
  siteName: string;
  whatsappNumber: string;
  phoneNumber: string;
  emailAddress: string;
  socialLinks: SettingsSocialLink[];
  instagramUrl: string;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export const SettingsProvider = ({
  children,
  settings,
}: PropsWithChildren<{ settings: ResolvedSettings }>) => {
  const { contact } = settings;
  // Only a phone LABELLED WhatsApp: with none, no WhatsApp button shows.
  const whatsapp = contact.phones.find((p) => p.label.toLowerCase().includes("whatsapp"));
  const instagram = contact.socialLinks.find((s) => s.platform.toLowerCase().includes("instagram"));

  return (
    <SettingsContext.Provider
      value={{
        ...settings,
        siteName: settings.brand.siteName.trim() || SITE.displayName,
        whatsappNumber: whatsapp?.value ?? "",
        phoneNumber: contact.phones[0]?.value ?? "",
        emailAddress: contact.emails[0]?.value ?? "",
        socialLinks: contact.socialLinks,
        instagramUrl: instagram?.url ?? "",
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSiteSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("useSiteSettings must be used within SettingsProvider");
  return context;
};
