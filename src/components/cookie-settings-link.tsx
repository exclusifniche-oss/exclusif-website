"use client";

import Box from "@mui/material/Box";
import { useConsentStore } from "@/features/consent/consent-store";
import { brand } from "@/theme/tokens";

/** "Cookie settings" at the foot of every page: opens the choices again. */
export const CookieSettingsLink = () => {
  const setSettingsOpen = useConsentStore((state) => state.setSettingsOpen);
  return (
    <Box
      component="button"
      type="button"
      onClick={() => setSettingsOpen(true)}
      sx={{
        p: 0,
        border: 0,
        background: "none",
        color: "inherit",
        font: "inherit",
        cursor: "pointer",
        textAlign: "left",
        textDecoration: "underline",
        textUnderlineOffset: 3,
        "&:hover": { color: brand.ivory },
      }}
    >
      Cookie settings
    </Box>
  );
};
