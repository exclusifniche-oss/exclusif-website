"use client";

import NextLink from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import { keyframes } from "@mui/material/styles";
import { CurrencyToggle } from "@/components/layout/currency-toggle";
import { PRIMARY_NAV, isActiveNav } from "@/components/layout/nav-links";
import { BagIcon, HeartIcon, ICON, MenuIcon, SearchIcon, UserIcon } from "@/components/ui/icons";
import { UnderlineLink, Wordmark } from "@/components/ui/primitives";
import { bagCount, useBagHydrated, useBagStore } from "@/hooks/use-bag-store";
import { useUiStore } from "@/hooks/use-ui-store";
import { useShopper } from "@/features/account/use-shopper";
import { alpha, brand } from "@/theme/tokens";

// A bottle added: the bag gives one small beat and its number pops in.
// (prefers-reduced-motion stills both — see the theme baseline.)
const bagBeat = keyframes`
  0% { transform: scale(1); }
  35% { transform: scale(1.18); }
  100% { transform: scale(1); }
`;
const badgePop = keyframes`
  0% { transform: scale(0.4); opacity: 0; }
  60% { transform: scale(1.15); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
`;

/** How long the bag drawer takes to slide away before the beat can be seen. */
const DRAWER_EXIT_MS = 250;

/**
 * Counts each time the bag gains a bottle once it has loaded (never for the
 * load itself). Adding usually opens the bag drawer, which covers the icon:
 * the beat then waits until the drawer has gone, so it is seen.
 */
const useBagBump = (count: number, ready: boolean, drawerOpen: boolean) => {
  const previous = useRef<number | null>(null);
  const owed = useRef(false);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (!ready) return;
    if (previous.current !== null && count > previous.current) {
      if (drawerOpen) owed.current = true;
      else setBump((b) => b + 1);
    }
    previous.current = count;
  }, [count, ready, drawerOpen]);
  useEffect(() => {
    if (drawerOpen || !owed.current) return;
    const timer = setTimeout(() => {
      owed.current = false;
      setBump((b) => b + 1);
    }, DRAWER_EXIT_MS);
    return () => clearTimeout(timer);
  }, [drawerOpen]);
  return bump;
};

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
  const bagOpen = useUiStore((s) => s.bagOpen);
  const bump = useBagBump(count, hydrated, bagOpen);
  const signedIn = Boolean(useShopper().data);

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
            href={signedIn ? "/account" : "/login"}
            aria-label={signedIn ? "Your account" : "Sign in"}
            sx={{ display: { xs: "none", sm: "inline-flex" } }}
          >
            <UserIcon {...ICON} />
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
            <Box
              component="span"
              key={`bag-${bump}`}
              sx={{ display: "inline-flex", animation: bump ? `${bagBeat} 450ms ease-out` : "none" }}
            >
              <BagIcon {...ICON} />
            </Box>
            {count > 0 ? (
              <Box
                component="span"
                key={`badge-${bump}`}
                sx={{
                  animation: bump ? `${badgePop} 400ms ease-out` : "none",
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
