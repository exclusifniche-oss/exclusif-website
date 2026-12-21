"use client";

import NextLink from "next/link";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import { CurrencyToggle } from "@/components/layout/currency-toggle";
import { GENDER_NAV, PRIMARY_NAV } from "@/components/layout/nav-links";
import { CloseIcon, HeartIcon, ICON, ICON_SM, SearchIcon, UserIcon } from "@/components/ui/icons";
import { Eyebrow } from "@/components/ui/primitives";
import { useBagHydrated, useBagStore } from "@/hooks/use-bag-store";
import { useUiStore } from "@/hooks/use-ui-store";
import { useShopper } from "@/features/account/use-shopper";
import { useSiteSettings } from "@/providers/settings-provider";
import { SITE } from "@/constants/site";
import { brand } from "@/theme/tokens";

export const MobileMenu = () => {
  const open = useUiStore((s) => s.menuOpen);
  const setOpen = useUiStore((s) => s.setMenuOpen);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const hydrated = useBagHydrated();
  const saved = useBagStore((s) => s.wishlist.length);
  const signedIn = Boolean(useShopper().data);
  const { phoneNumber, emailAddress } = useSiteSettings();
  const close = () => setOpen(false);

  return (
    <Drawer
      anchor="left"
      open={open}
      onClose={close}
      slotProps={{ paper: { sx: { width: "88vw", maxWidth: 360, display: "flex" } } }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: 3,
          py: 2.25,
          borderBottom: `1px solid ${brand.stone}`,
        }}
      >
        <Eyebrow small tone="ink">
          Menu
        </Eyebrow>
        <IconButton aria-label="Close menu" onClick={close} sx={{ mr: -1.25 }}>
          <CloseIcon {...ICON} />
        </IconButton>
      </Box>

      <Box component="nav" aria-label="Menu" sx={{ px: 3, pt: 2 }}>
        {PRIMARY_NAV.map((item) => (
          <Box key={item.href} sx={{ borderBottom: `1px solid ${brand.stone}` }}>
            <Box
              component={NextLink}
              href={item.href}
              onClick={close}
              sx={{
                display: "block",
                py: 2,
                fontFamily: "var(--font-cormorant), serif",
                fontSize: 26,
                lineHeight: 1.1,
                "&:hover": { color: brand.cognac },
              }}
            >
              {item.label}
            </Box>
            {/* Shop by gender (Unisex · Feminine · Masculine), straight from the menu. */}
            {item.href === "/shop" ? (
              <Box
                component="ul"
                aria-label="Shop by gender"
                sx={{ listStyle: "none", m: 0, p: 0, mt: -0.5, pb: 2, display: "flex", flexWrap: "wrap", gap: 1 }}
              >
                {GENDER_NAV.map((link) => (
                  <li key={link.href}>
                    <Box
                      component={NextLink}
                      href={link.href}
                      onClick={close}
                      sx={{
                        display: "inline-flex",
                        alignItems: "center",
                        minHeight: 40,
                        px: 1.75,
                        border: `1px solid ${brand.stone}`,
                        bgcolor: brand.paper,
                        fontSize: 11,
                        letterSpacing: "0.16em",
                        textTransform: "uppercase",
                        "&:hover": { borderColor: brand.ink },
                      }}
                    >
                      {link.label}
                    </Box>
                  </li>
                ))}
              </Box>
            ) : null}
          </Box>
        ))}
      </Box>

      <Box sx={{ px: 3, pt: 3, display: "grid", gap: 2 }}>
        <ButtonBase
          onClick={() => {
            close();
            setSearchOpen(true);
          }}
          sx={{ justifyContent: "flex-start", gap: 1.5, fontSize: 14, color: brand.muted }}
        >
          <SearchIcon {...ICON_SM} /> Search fragrances
        </ButtonBase>
        <Box
          component={NextLink}
          href="/wishlist"
          onClick={close}
          sx={{ display: "flex", alignItems: "center", gap: 1.5, fontSize: 14, color: brand.muted }}
        >
          <HeartIcon {...ICON_SM} /> Wishlist ({hydrated ? saved : 0})
        </Box>
        <Box
          component={NextLink}
          href={signedIn ? "/account" : "/login"}
          onClick={close}
          sx={{ display: "flex", alignItems: "center", gap: 1.5, fontSize: 14, color: brand.muted }}
        >
          <UserIcon {...ICON_SM} /> {signedIn ? "Your account" : "Sign in"}
        </Box>
        <Box sx={{ pt: 2 }}>
          <Eyebrow small tone="ink" sx={{ mb: 1.5 }}>
            Currency
          </Eyebrow>
          <CurrencyToggle size="md" />
        </Box>
      </Box>

      <Box sx={{ mt: "auto", px: 3, py: 3, borderTop: `1px solid ${brand.stone}`, fontSize: 14 }}>
        <Eyebrow small tone="ink" sx={{ mb: 1.5 }}>
          {SITE.city}
        </Eyebrow>
        {phoneNumber ? (
          <Box component="a" href={`tel:${phoneNumber.replace(/\s/g, "")}`} sx={{ display: "block", color: brand.muted }}>
            {phoneNumber}
          </Box>
        ) : null}
        {emailAddress ? (
          <Box
            component="a"
            href={`mailto:${emailAddress}`}
            sx={{ display: "inline-block", mt: 0.5, color: brand.muted, borderBottom: `1px solid ${brand.stone}` }}
          >
            {emailAddress}
          </Box>
        ) : null}
      </Box>
    </Drawer>
  );
};
