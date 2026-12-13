"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Checkbox from "@mui/material/Checkbox";
import Drawer from "@mui/material/Drawer";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import InputBase from "@mui/material/InputBase";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Typography from "@mui/material/Typography";
import { ProductGrid } from "@/components/product-card";
import { ChevronDownIcon, CloseIcon, FiltersIcon, ICON, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { Eyebrow } from "@/components/ui/primitives";
import { visuallyHidden } from "@/components/ui/visually-hidden";
import {
  PAGE_SIZE,
  SORTS,
  shopQueryString,
  type FacetOption,
  type ShopFacets,
  type ShopQuery,
  type ShopSort,
} from "@/features/catalog/query";
import type { Fragrance } from "@/features/catalog/types";
import { useCurrencyStore } from "@/hooks/use-currency-store";
import { brand } from "@/theme/tokens";
import { convertFromBaseCurrency, convertToBaseCurrency } from "@/utils/currency";

type ListKey = "houses" | "families" | "genders" | "concentrations" | "sizes";

const GROUPS: Array<{ key: ListKey; title: string; open: boolean }> = [
  { key: "houses", title: "House", open: true },
  { key: "families", title: "Scent family", open: true },
  { key: "genders", title: "Gender", open: true },
  { key: "concentrations", title: "Concentration", open: false },
  { key: "sizes", title: "Size", open: false },
];

const valuesOf = (query: ShopQuery, key: ListKey): string[] =>
  key === "sizes" ? query.sizes.map(String) : query[key];

/** Pushes a new query to the URL; the server page re-renders the grid. */
const useShopNavigation = (basePath: string) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = (next: ShopQuery) =>
    startTransition(() => router.replace(`${basePath}${shopQueryString(next)}`, { scroll: false }));
  return { go, pending };
};

/**
 * Shows the matching fragrances `PAGE_SIZE` at a time and reveals the next
 * batch when the visitor nears the end of the grid. It stays on the page —
 * no navigation, so the scroll position never moves. The count is kept in the
 * URL (history.replaceState) so a refresh or coming back from a product keeps it.
 * A new filter or sort starts again from the query's own limit.
 */
const useReveal = (query: ShopQuery, matches: number) => {
  const filterKey = shopQueryString({ ...query, limit: PAGE_SIZE });
  const [view, setView] = useState({ key: filterKey, count: query.limit });
  const count = Math.min(view.key === filterKey ? view.count : query.limit, matches);
  const hasMore = count < matches;

  const showMore = useCallback(
    () => setView((v) => ({ key: filterKey, count: (v.key === filterKey ? v.count : query.limit) + PAGE_SIZE })),
    [filterKey, query.limit],
  );

  // Keep the count in the address bar without navigating (no server request, no scroll).
  useEffect(() => {
    if (view.key !== filterKey || view.count === query.limit) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("limit", String(view.count));
      window.history.replaceState(window.history.state, "", url);
    } catch {
      // The URL is a convenience; the grid works without it.
    }
  }, [view, filterKey, query.limit]);

  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && showMore(), {
      rootMargin: "0px 0px 600px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, count, showMore]);

  return { count, hasMore, showMore, sentinel };
};

const FilterGroup = ({
  title,
  defaultOpen,
  children,
}: {
  title: string;
  defaultOpen: boolean;
  children: ReactNode;
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Accordion expanded={open} onChange={() => setOpen(!open)}>
      <AccordionSummary expandIcon={open ? <MinusIcon size={14} /> : <PlusIcon size={14} />} sx={{ "& .MuiAccordionSummary-expandIconWrapper": { transform: "none !important" } }}>
        <Eyebrow small tone="ink" component="h3">
          {title}
        </Eyebrow>
      </AccordionSummary>
      <AccordionDetails sx={{ pb: 2.5 }}>{children}</AccordionDetails>
    </Accordion>
  );
};

const CheckList = ({
  options,
  selected,
  onToggle,
}: {
  options: FacetOption[];
  selected: string[];
  onToggle: (value: string) => void;
}) => (
  <Box sx={{ display: "grid", gap: 0.25 }}>
    {options.map((option) => (
      <FormControlLabel
        key={option.value}
        control={
          <Checkbox checked={selected.includes(option.value)} onChange={() => onToggle(option.value)} />
        }
        label={option.label}
        sx={{ m: 0, "& .MuiFormControlLabel-label": { fontSize: 14, color: brand.muted } }}
      />
    ))}
  </Box>
);

const PriceRange = ({
  query,
  facets,
  onApply,
}: {
  query: ShopQuery;
  facets: ShopFacets;
  onApply: (min: number | null, max: number | null) => void;
}) => {
  const currency = useCurrencyStore((s) => s.currency);
  const rates = useCurrencyStore((s) => s.rates);
  const show = (tzs: number | null) =>
    tzs === null ? "" : String(Math.round(convertFromBaseCurrency(tzs, currency, rates)));
  const [min, setMin] = useState(show(query.min));
  const [max, setMax] = useState(show(query.max));
  useEffect(() => {
    setMin(show(query.min));
    setMax(show(query.max));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.min, query.max, currency]);

  const apply = () => {
    const toTzs = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? null : Math.round(convertToBaseCurrency(Number(v), currency, rates)));
    onApply(toTzs(min), toTzs(max));
  };
  const input = {
    flex: 1,
    border: `1px solid ${brand.stone}`,
    bgcolor: brand.paper,
    px: 1.25,
    height: 40,
    fontSize: 13,
  } as const;

  return (
    <Box
      component="form"
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
      sx={{ display: "flex", alignItems: "center", gap: 1.5 }}
    >
      <InputBase
        value={min}
        onChange={(e) => setMin(e.target.value.replace(/[^\d]/g, ""))}
        onBlur={apply}
        placeholder={Math.round(convertFromBaseCurrency(facets.priceMin, currency, rates)).toLocaleString("en-US")}
        inputProps={{ inputMode: "numeric", "aria-label": `Minimum price (${currency})` }}
        sx={input}
      />
      <Box sx={{ width: 10, height: "1px", bgcolor: brand.muted }} />
      <InputBase
        value={max}
        onChange={(e) => setMax(e.target.value.replace(/[^\d]/g, ""))}
        onBlur={apply}
        placeholder={Math.round(convertFromBaseCurrency(facets.priceMax, currency, rates)).toLocaleString("en-US")}
        inputProps={{ inputMode: "numeric", "aria-label": `Maximum price (${currency})` }}
        sx={input}
      />
    </Box>
  );
};

const Filters = ({
  query,
  facets,
  hide,
  go,
}: {
  query: ShopQuery;
  facets: ShopFacets;
  hide?: ListKey[];
  go: (next: ShopQuery) => void;
}) => {
  const currency = useCurrencyStore((s) => s.currency);
  const toggle = (key: ListKey, value: string) => {
    const current = valuesOf(query, key);
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    go({
      ...query,
      limit: PAGE_SIZE,
      ...(key === "sizes" ? { sizes: next.map(Number) } : { [key]: next }),
    });
  };

  return (
    <Box>
      {GROUPS.filter((g) => !hide?.includes(g.key) && facets[g.key].length > 0).map((group) => (
        <FilterGroup key={group.key} title={group.title} defaultOpen={group.open}>
          <CheckList
            options={facets[group.key]}
            selected={valuesOf(query, group.key)}
            onToggle={(value) => toggle(group.key, value)}
          />
        </FilterGroup>
      ))}
      {facets.priceMax > 0 ? (
        <FilterGroup title={`Price (${currency})`} defaultOpen>
          <PriceRange query={query} facets={facets} onApply={(min, max) => go({ ...query, min, max, limit: PAGE_SIZE })} />
        </FilterGroup>
      ) : null}
      <Box sx={{ pt: 2 }}>
        <FormControlLabel
          control={
            <Checkbox checked={query.inStock} onChange={() => go({ ...query, inStock: !query.inStock, limit: PAGE_SIZE })} />
          }
          label="In stock only"
          sx={{ m: 0, "& .MuiFormControlLabel-label": { fontSize: 14, color: brand.muted } }}
        />
      </Box>
    </Box>
  );
};

const ActiveChips = ({
  query,
  facets,
  go,
  hide,
}: {
  query: ShopQuery;
  facets: ShopFacets;
  go: (next: ShopQuery) => void;
  hide?: ListKey[];
}) => {
  const currency = useCurrencyStore((s) => s.currency);
  const rates = useCurrencyStore((s) => s.rates);
  const chips: Array<{ label: string; remove: () => void }> = [];
  for (const group of GROUPS) {
    if (hide?.includes(group.key)) continue;
    for (const value of valuesOf(query, group.key)) {
      const label = facets[group.key].find((o) => o.value === value)?.label ?? value;
      chips.push({
        label,
        remove: () => {
          const next = valuesOf(query, group.key).filter((v) => v !== value);
          go({ ...query, ...(group.key === "sizes" ? { sizes: next.map(Number) } : { [group.key]: next }) });
        },
      });
    }
  }
  if (query.q) chips.push({ label: `“${query.q}”`, remove: () => go({ ...query, q: "" }) });
  if (query.min !== null || query.max !== null) {
    const fmt = (v: number | null) => (v === null ? "…" : Math.round(convertFromBaseCurrency(v, currency, rates)).toLocaleString("en-US"));
    chips.push({ label: `${currency} ${fmt(query.min)} – ${fmt(query.max)}`, remove: () => go({ ...query, min: null, max: null }) });
  }
  if (query.inStock) chips.push({ label: "In stock", remove: () => go({ ...query, inStock: false }) });
  if (!chips.length) return null;

  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mb: 3 }}>
      {chips.map((chip) => (
        <ButtonBase
          key={chip.label}
          onClick={chip.remove}
          aria-label={`Remove filter ${chip.label}`}
          sx={{
            gap: 1,
            border: `1px solid ${brand.stone}`,
            bgcolor: brand.paper,
            px: 1.5,
            py: 0.75,
            fontSize: 12,
            "&:hover": { borderColor: brand.ink },
          }}
        >
          {chip.label} <CloseIcon size={12} strokeWidth={1.5} />
        </ButtonBase>
      ))}
      <Button
        variant="text"
        sx={{ ml: 1, fontSize: 10, color: brand.cognac }}
        onClick={() =>
          go({
            ...query,
            houses: hide?.includes("houses") ? query.houses : [],
            families: [],
            genders: [],
            concentrations: [],
            sizes: [],
            min: null,
            max: null,
            inStock: false,
            q: "",
            limit: PAGE_SIZE,
          })
        }
      >
        Clear all
      </Button>
    </Box>
  );
};

const SortSelect = ({ query, go }: { query: ShopQuery; go: (next: ShopQuery) => void }) => (
  <Select
    value={query.sort}
    onChange={(event) => go({ ...query, sort: event.target.value as ShopSort })}
    IconComponent={(props) => <ChevronDownIcon {...props} size={14} strokeWidth={1.5} style={{ right: 12 }} />}
    inputProps={{ "aria-label": "Sort by" }}
    sx={{
      minWidth: { xs: 0, sm: 196 },
      height: 42,
      fontSize: 11,
      letterSpacing: "0.16em",
      textTransform: "uppercase",
      "& .MuiSelect-select": { py: 1.25, pl: 2 },
    }}
    MenuProps={{ PaperProps: { sx: { borderRadius: 0, mt: 0.5 } } }}
  >
    {SORTS.map((s) => (
      <MenuItem key={s.value} value={s.value} sx={{ fontSize: 13 }}>
        {s.label}
      </MenuItem>
    ))}
  </Select>
);

export const ShopClient = ({
  basePath,
  query,
  facets,
  items,
  total,
  hide,
  heading,
}: {
  basePath: string;
  query: ShopQuery;
  facets: ShopFacets;
  items: Fragrance[];
  total: number;
  hide?: ListKey[];
  heading?: ReactNode;
}) => {
  const { go, pending } = useShopNavigation(basePath);
  const { count, hasMore, showMore, sentinel } = useReveal(query, items.length);
  const shown = items.slice(0, count);
  const [sheetOpen, setSheetOpen] = useState(false);
  const pathname = usePathname();
  const filterCount =
    GROUPS.filter((g) => !hide?.includes(g.key)).reduce((n, g) => n + valuesOf(query, g.key).length, 0) +
    (query.min !== null || query.max !== null ? 1 : 0) +
    (query.inStock ? 1 : 0);

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "236px 1fr" }, gap: { lg: 7 }, pt: { xs: 3, md: 4 }, pb: { xs: 10, md: 14 } }}>
      <Box component="aside" aria-label="Filters" sx={{ display: { xs: "none", lg: "block" } }}>
        <Eyebrow small tone="ink" component="h2" sx={{ pb: 2, borderBottom: `1px solid ${brand.stone}` }}>
          Filters
        </Eyebrow>
        <Filters query={query} facets={facets} hide={hide} go={go} />
      </Box>

      <Box>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mb: 3 }}>
          <Box sx={{ minWidth: 0 }}>{heading}</Box>
          <Box sx={{ display: "flex", gap: 1, ml: "auto" }}>
            <Button
              variant="outlined"
              onClick={() => setSheetOpen(true)}
              startIcon={<FiltersIcon size={14} strokeWidth={1.5} />}
              sx={{ display: { lg: "none" }, minHeight: 42, px: 2 }}
            >
              Filters{filterCount ? ` (${filterCount})` : ""}
            </Button>
            <SortSelect query={query} go={go} />
          </Box>
        </Box>

        <ActiveChips query={query} facets={facets} go={go} hide={hide} />

        {/* The page title is the h1 and each card an h3: this keeps the outline whole. */}
        <Box component="h2" sx={visuallyHidden}>
          Fragrances
        </Box>
        <Box sx={{ opacity: pending ? 0.55 : 1, transition: "opacity .3s" }} aria-busy={pending}>
          {items.length ? (
            <ProductGrid fragrances={shown} />
          ) : (
            <Box sx={{ py: 10, textAlign: "center", border: `1px solid ${brand.stone}`, bgcolor: brand.paper }}>
              <Typography sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 28 }}>
                Nothing matches those filters
              </Typography>
              <Typography sx={{ mt: 1, color: brand.muted, fontSize: 14 }}>
                Try removing one, or ask us on WhatsApp — we may have it on order.
              </Typography>
              <Button variant="outlined" component={NextLink} href={pathname} sx={{ mt: 3 }}>
                Clear filters
              </Button>
            </Box>
          )}
        </Box>

        {hasMore ? (
          <Box ref={sentinel} sx={{ mt: 7, textAlign: "center" }}>
            <Button variant="outlined" onClick={showMore}>
              Load more
            </Button>
            <Typography sx={{ mt: 1.5, fontSize: 12, color: brand.muted }}>
              Showing {shown.length} of {total}
            </Typography>
          </Box>
        ) : shown.length > PAGE_SIZE ? (
          <Typography sx={{ mt: 6, textAlign: "center", fontSize: 12, color: brand.muted }}>
            Showing all {total}
          </Typography>
        ) : null}
      </Box>

      <Drawer
        anchor="bottom"
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        slotProps={{ paper: { sx: { height: "92dvh", display: "flex" } } }}
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 2.5, py: 2, borderBottom: `1px solid ${brand.stone}` }}>
          <Eyebrow small tone="ink" component="h2">
            Filters
          </Eyebrow>
          <IconButton aria-label="Close filters" onClick={() => setSheetOpen(false)} sx={{ mr: -1.25 }}>
            <CloseIcon {...ICON} />
          </IconButton>
        </Box>
        <Box sx={{ flex: 1, overflowY: "auto", px: 2.5 }}>
          <Filters query={query} facets={facets} hide={hide} go={go} />
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, px: 2.5, py: 2, borderTop: `1px solid ${brand.stone}` }}>
          <Button
            variant="text"
            sx={{ fontSize: 10 }}
            onClick={() =>
              go({ ...query, houses: hide?.includes("houses") ? query.houses : [], families: [], genders: [], concentrations: [], sizes: [], min: null, max: null, inStock: false, limit: PAGE_SIZE })
            }
          >
            Clear all
          </Button>
          <Button variant="contained" fullWidth onClick={() => setSheetOpen(false)} disabled={pending}>
            {pending ? "Updating…" : `Show ${total} fragrance${total === 1 ? "" : "s"}`}
          </Button>
        </Box>
      </Drawer>
    </Box>
  );
};
