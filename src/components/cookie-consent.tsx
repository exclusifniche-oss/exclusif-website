"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button, Paper, Stack, Typography } from "@mui/material";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type Choice = "accepted" | "declined" | null;

/**
 * The visitor's answer about analytics cookies, kept in their own browser.
 * Only Google Analytics asks: the site's other cookies are strictly
 * necessary, so a shop without a measurement ID never shows the banner.
 */
const useCookieConsent = create<{
  choice: Choice;
  choose: (choice: Choice) => void;
}>()(
  persist((set) => ({ choice: null, choose: (choice) => set({ choice }) }), {
    name: "cookie-consent",
  }),
);

/** The stored choice only after the first render, so the server's HTML matches. */
const useChoice = () => {
  const choice = useCookieConsent((state) => state.choice);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? choice : undefined;
};

/** Renders analytics only once the visitor has said yes. */
export const CookieConsentGate = ({ children }: { children: ReactNode }) =>
  useChoice() === "accepted" ? <>{children}</> : null;

export const CookieBanner = ({ measurementId }: { measurementId: string }) => {
  const choice = useChoice();
  const choose = useCookieConsent((state) => state.choose);

  // Saying no after yes: tell gtag, already loaded this visit, to stop.
  useEffect(() => {
    (window as unknown as Record<string, boolean>)[
      `ga-disable-${measurementId}`
    ] = choice === "declined";
  }, [choice, measurementId]);

  if (choice !== null) return null;

  return (
    <Paper
      role="dialog"
      aria-label="Cookies"
      elevation={6}
      sx={{
        position: "fixed",
        left: { xs: 16, sm: 24 },
        right: { xs: 16, sm: "auto" },
        bottom: { xs: 16, sm: 24 },
        maxWidth: 420,
        p: 2.5,
        zIndex: (theme) => theme.zIndex.snackbar,
      }}
    >
      <Stack spacing={1.5}>
        <Typography variant="body2">
          We&apos;d like to use Google Analytics cookies to see which pages
          people visit, so we can improve the shop. Nothing else depends on
          them. See our <Link href="/privacy#cookies">privacy policy</Link>.
        </Typography>
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button variant="outlined" onClick={() => choose("declined")}>
            Decline
          </Button>
          <Button variant="contained" onClick={() => choose("accepted")}>
            Accept
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
};

/** "Cookie settings" at the foot of every page: asks again. */
export const CookieSettingsLink = () => {
  const choose = useCookieConsent((state) => state.choose);
  return (
    <Typography
      component="button"
      type="button"
      onClick={() => choose(null)}
      sx={{
        p: 0,
        border: 0,
        background: "none",
        color: "inherit",
        font: "inherit",
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      Cookie settings
    </Typography>
  );
};
