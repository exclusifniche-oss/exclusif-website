"use client";

import NextLink from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import { CurrencyToggle } from "@/components/layout/currency-toggle";
import { PRIMARY_NAV, isActiveNav } from "@/components/layout/nav-links";
import { BagIcon, HeartIcon, ICON, MenuIcon, SearchIcon } from "@/components/ui/icons";
import { UnderlineLink, Wordmark } from "@/components/ui/primitives";
import { bagCount, useBagHydrated, useBagStore } from "@/hooks/use-bag-store";
import { useUiStore } from "@/hooks/use-ui-store";
import { alpha, brand } from "@/theme/tokens";

const PrimaryNav = () => {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  return (
    <Box
      component="nav"
      aria-label="Primary"
      sx={{ display: { xs: "none", lg: "flex" }, alignItems: "center", gap: 3.5 }}
    >
      {PRIMARY_NAV.map((item) => (
        <UnderlineLink
          key={item.href}
          href={item.href}
          active={isActiveNav(item.href, pathname, search)}
          style={{ fontSize: 10, letterSpacing: "0.18em", textTransform: "uppercase", fontWeight: 500 }}
        >
          {item.label}
        </UnderlineLink>
      ))}
    </Box>
  );
};

export const SiteHeader = () => {
  const setMenuOpen = useUiStore((s) => s.setMenuOpen);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const setBagOpen = useUiStore((s) => s.setBagOpen);
  const hydrated = useBagHydrated();
  const lines = useBagStore((s) => s.lines);
  const wishlist = useBagStore((s) => s.wishlist);
  const count = hydrated ? bagCount(lines) : 0;
  const saved = hydrated ? wishlist.length : 0;

  return (
    <Box
      component="header"
      sx={{
        position: "sticky",
        top: 0,
        zIndex: 40,
        borderBottom: `1px solid ${alpha.stone70}`,
        bgcolor: alpha.ivory90,
        backdropFilter: "blur(12px)",
      }}
    >
      <Box
        sx={{
          mx: "auto",
          maxWidth: 1440,
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr",
          alignItems: "center",
          gap: 1.5,
          height: { xs: 64, md: 80 },
          px: { xs: 2.5, md: 4 },
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 3 }}>
          <IconButton
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
            sx={{ display: { lg: "none" }, ml: -1.25 }}
          >
            <MenuIcon {...ICON} />
          </IconButton>
          <Suspense fallback={null}>
            <PrimaryNav />
          </Suspense>
        </Box>

        <Wordmark size={{ xs: 15, md: 18 }} />

        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: { xs: 0, md: 1 } }}>
          <Box sx={{ display: { xs: "none", md: "block" }, mr: 1 }}>
            <CurrencyToggle />
          </Box>
          <IconButton aria-label="Search" onClick={() => setSearchOpen(true)}>
            <SearchIcon {...ICON} />
          </IconButton>
          <IconButton
            component={NextLink}
            href="/wishlist"
            aria-label={`Wishlist, ${saved} saved`}
            sx={{ display: { xs: "none", sm: "inline-flex" } }}
          >
            <HeartIcon {...ICON} />
          </IconButton>
          <IconButton
            aria-label={`Bag, ${count} item${count === 1 ? "" : "s"}`}
            onClick={() => setBagOpen(true)}
            sx={{ position: "relative", mr: { xs: -1.25, md: 0 } }}
          >
            <BagIcon {...ICON} />
            {count > 0 ? (
              <Box
                component="span"
                sx={{
                  position: "absolute",
                  top: 0,
                  right: 0,
                  minWidth: 18,
                  height: 18,
                  px: 0.5,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  bgcolor: brand.ink,
                  color: brand.ivory,
                  fontSize: 10,
                  lineHeight: 1,
                }}
              >
                {count}
              </Box>
            ) : null}
          </IconButton>
        </Box>
      </Box>
    </Box>
  );
};
