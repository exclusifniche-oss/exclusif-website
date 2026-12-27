"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import InputBase from "@mui/material/InputBase";
import Typography from "@mui/material/Typography";
import type { SearchResult } from "@/app/api/search/route";
import { CloseIcon, ICON, SearchIcon } from "@/components/ui/icons";
import { ActionLink, Eyebrow } from "@/components/ui/primitives";
import { useMoney } from "@/hooks/use-currency-store";
import { useUiStore } from "@/hooks/use-ui-store";
import { brand } from "@/theme/tokens";

const useDebounced = (value: string, ms: number) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
};

const SUGGESTIONS = ["Oud", "Iris", "Amber", "Vanilla", "Citrus", "Leather"];

export const SearchOverlay = () => {
  const open = useUiStore((s) => s.searchOpen);
  const setOpen = useUiStore((s) => s.setSearchOpen);
  const [q, setQ] = useState("");
  const query = useDebounced(q.trim(), 250);
  const { format } = useMoney();

  const { data, isFetching } = useQuery({
    queryKey: ["search", query],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal });
      if (!response.ok) throw new Error("Search failed");
      return (await response.json()) as SearchResult;
    },
    enabled: open && query.length >= 2,
    // A result is kept a minute; "nothing" is asked again every time.
    staleTime: (cached) => {
      const found = cached.state.data;
      return found && (found.fragrances.length > 0 || found.houses.length > 0) ? 60_000 : 0;
    },
  });

  const close = () => setOpen(false);
  const hasQuery = query.length >= 2;
  const empty = hasQuery && !isFetching && data && !data.fragrances.length && !data.houses.length;

  return (
    <Dialog
      fullScreen
      open={open}
      onClose={close}
      TransitionProps={{ onExited: () => setQ("") }}
      aria-label="Search"
    >
      <Box sx={{ mx: "auto", width: "100%", maxWidth: 752, px: { xs: 2.5, md: 3 }, py: { xs: 3, md: 5 } }}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Eyebrow small tone="ink">
            Search
          </Eyebrow>
          <IconButton aria-label="Close search" onClick={close} sx={{ mr: -1.25 }}>
            <CloseIcon {...ICON} />
          </IconButton>
        </Box>

        <Box
          component="form"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (q.trim()) window.location.assign(`/shop?q=${encodeURIComponent(q.trim())}`);
          }}
          sx={{
            mt: { xs: 3, md: 4 },
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            borderBottom: `1px solid ${brand.stone}`,
            pb: 1.5,
          }}
        >
          <SearchIcon size={18} strokeWidth={1.5} color={brand.muted} />
          <InputBase
            autoFocus
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Search houses, fragrances or notes"
            inputProps={{ "aria-label": "Search houses, fragrances or notes", enterKeyHint: "search" }}
            sx={{
              flex: 1,
              fontFamily: "var(--font-cormorant), serif",
              fontSize: { xs: 26, md: 32 },
              "& input::placeholder": { color: brand.muted, opacity: 0.6 },
            }}
          />
        </Box>

        {!hasQuery ? (
          <Box sx={{ mt: 4 }}>
            <Eyebrow small tone="ink" sx={{ mb: 2 }}>
              Popular notes
            </Eyebrow>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {SUGGESTIONS.map((s) => (
                <Box
                  key={s}
                  component="button"
                  type="button"
                  onClick={() => setQ(s)}
                  sx={{
                    border: `1px solid ${brand.stone}`,
                    bgcolor: "transparent",
                    px: 2,
                    py: 1,
                    font: "inherit",
                    fontSize: 13,
                    cursor: "pointer",
                    "&:hover": { borderColor: brand.ink },
                  }}
                >
                  {s}
                </Box>
              ))}
            </Box>
          </Box>
        ) : null}

        {data?.fragrances.length ? (
          <Box sx={{ mt: 4 }}>
            <Eyebrow small tone="ink" sx={{ mb: 1 }}>
              Fragrances
            </Eyebrow>
            {data.fragrances.map((f) => (
              <Box
                key={f.slug}
                component={NextLink}
                href={`/fragrance/${f.slug}`}
                onClick={close}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 2,
                  py: 1.5,
                  borderBottom: `1px solid ${brand.stone}`,
                  "&:hover .name": { color: brand.cognac },
                }}
              >
                <Box sx={{ position: "relative", width: 52, height: 64, flexShrink: 0, bgcolor: brand.stone }}>
                  {f.image ? <Image src={f.image} alt={`${f.name}${f.houseName ? ` by ${f.houseName}` : ""}`} fill sizes="52px" style={{ objectFit: "cover" }} /> : null}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {f.houseName ? (
                    <Eyebrow small tone="muted">
                      {f.houseName}
                    </Eyebrow>
                  ) : null}
                  <Typography className="name" sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 20, lineHeight: 1.2 }}>
                    {f.name}
                  </Typography>
                  {f.concentration ? (
                    <Typography sx={{ fontSize: 12, color: brand.muted }}>{f.concentration}</Typography>
                  ) : null}
                </Box>
                <Typography sx={{ fontSize: 14, flexShrink: 0 }}>
                  {f.multipleSizes ? "From " : ""}
                  {format(f.priceFrom)}
                </Typography>
              </Box>
            ))}
          </Box>
        ) : null}

        {data?.houses.length ? (
          <Box sx={{ mt: 4 }}>
            <Eyebrow small tone="ink" sx={{ mb: 1 }}>
              Houses
            </Eyebrow>
            {data.houses.map((h) => (
              <Box
                key={h.slug}
                component={NextLink}
                href={`/houses/${h.slug}`}
                onClick={close}
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  py: 1.5,
                  borderBottom: `1px solid ${brand.stone}`,
                  fontFamily: "var(--font-cormorant), serif",
                  fontSize: 20,
                  "&:hover": { color: brand.cognac },
                }}
              >
                {h.name}
                <Eyebrow small tone="muted" component="span">
                  {h.country}
                </Eyebrow>
              </Box>
            ))}
          </Box>
        ) : null}

        {empty ? (
          <Typography sx={{ mt: 4, color: brand.muted }}>
            Nothing matches “{query}”. Try a house, a note such as oud or iris, or a family.
          </Typography>
        ) : null}

        <Box sx={{ mt: 4 }}>
          <ActionLink href={hasQuery ? `/shop?q=${encodeURIComponent(query)}` : "/shop"} tone="cognac" onClick={close}>
            {hasQuery ? "See every result" : "Browse the full collection"}
          </ActionLink>
        </Box>
      </Box>
    </Dialog>
  );
};
