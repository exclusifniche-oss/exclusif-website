import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Consent } from "@/features/consent/consent-logic";

/**
 * The visitor's cookie choice, kept on their own device, and whether the
 * cookie settings are open. Small on purpose: the footer's "Cookie settings"
 * link imports only this, not the banner and its dialog.
 */
export const useConsentStore = create<{
  consent: Consent | null;
  settingsOpen: boolean;
  save: (consent: Consent) => void;
  setSettingsOpen: (open: boolean) => void;
}>()(
  persist(
    (set) => ({
      consent: null,
      settingsOpen: false,
      save: (consent) => set({ consent, settingsOpen: false }),
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
    }),
    // v1 ("cookie-consent") asked about Google Analytics only; a new key asks everyone again.
    { name: "cookie-consent-v2", partialize: (state) => ({ consent: state.consent }) },
  ),
);
