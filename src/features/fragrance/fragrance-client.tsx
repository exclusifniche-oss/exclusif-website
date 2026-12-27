"use client";

import { genderLabel } from "@/features/catalog/query";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import { ProductCard } from "@/components/product-card";
import {
  ChevronDownIcon,
  FlowerIcon,
  HeartIcon,
  LeafIcon,
  MoonIcon,
  SnowflakeIcon,
  SunIcon,
  TreesIcon,
  WhatsAppIcon,
  WindIcon,
} from "@/components/ui/icons";
import { RecentlyViewed } from "@/components/recently-viewed";
import { recordRecentlyViewed } from "@/hooks/use-recently-viewed";
import { Reveal } from "@/components/motion";
import { ActionLink, Eyebrow, Frame, SectionHeading } from "@/components/ui/primitives";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { useAddToBag } from "@/features/cart/use-add-to-bag";
import { sizeText } from "@/features/catalog/size-text";
import type { Fragrance, ReviewSummary, SizeOption } from "@/features/catalog/types";
import { FragranceGallery } from "@/features/fragrance/fragrance-gallery";
import { Stars } from "@/features/fragrance/stars";
import { MAX_QUANTITY, useBagHydrated, useBagStore } from "@/hooks/use-bag-store";
import { useMoney } from "@/hooks/use-currency-store";
import { useUiStore } from "@/hooks/use-ui-store";
import { useWhatsApp, useWhatsAppPage } from "@/features/whatsapp/use-whatsapp";
import { formatTzs, productMessage, WHATSAPP_WORDS } from "@/features/whatsapp/whatsapp";
import { WHATSAPP_LANGUAGE } from "@/constants/whatsapp";
import { brand } from "@/theme/tokens";

const serif = "var(--font-cormorant), serif";

const stockText = (size: SizeOption) =>
  size.stockStatus === "OUT_OF_STOCK" ? "Sold out" : size.stockStatus === "LOW_STOCK" ? "Only a few left" : "In stock";

const SEASON_ICON: Record<string, typeof SunIcon> = {
  spring: FlowerIcon,
  summer: SunIcon,
  autumn: LeafIcon,
  fall: LeafIcon,
  winter: SnowflakeIcon,
};

const Meter = ({ label, value }: { label: string; value: number }) => (
  <Box>
    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
      <Eyebrow small tone="ink">
        {label}
      </Eyebrow>
      <Typography sx={{ fontSize: 11, color: brand.muted }}>{value}/5</Typography>
    </Box>
    <Box role="meter" aria-label={label} aria-valuemin={1} aria-valuemax={5} aria-valuenow={value} sx={{ mt: 1, display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 0.5 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Box key={n} sx={{ height: 3, bgcolor: n <= value ? brand.ink : brand.stone }} />
      ))}
    </Box>
  </Box>
);

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Box>
    <Eyebrow small tone="muted">
      {label}
    </Eyebrow>
    <Box sx={{ mt: 1, fontSize: 14 }}>{children}</Box>
  </Box>
);

// Top notes are the first breath, the heart blooms after, the base stays: each
// tier a little wider than the one above, so the three read as a pyramid.
const PYRAMID_TIERS = [
  { key: "top", label: "Top", hint: "The first impression", Icon: WindIcon, inset: { xs: "10%", md: "16%" } },
  { key: "heart", label: "Heart", hint: "Once it settles", Icon: FlowerIcon, inset: { xs: "5%", md: "8%" } },
  { key: "base", label: "Base", hint: "What stays on the skin", Icon: TreesIcon, inset: { xs: 0, md: 0 } },
] as const;

const Pyramid = ({ fragrance }: { fragrance: Fragrance }) => {
  const rows = PYRAMID_TIERS.map((tier) => ({ ...tier, notes: fragrance.notes[tier.key] })).filter((r) => r.notes.length);
  if (!rows.length) return null;
  return (
    <Box>
      <Typography variant="h2" sx={{ fontSize: { xs: 28, md: 30 }, pb: 2.5, borderBottom: `1px solid ${brand.stone}` }}>
        Olfactory pyramid
      </Typography>
      <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0, pt: 2.5 }}>
        {rows.map(({ key, label, hint, Icon, inset, notes }) => (
          <Box
            component="li"
            key={key}
            sx={{
              mx: inset,
              mb: 1,
              px: { xs: 2, md: 3 },
              py: 2,
              textAlign: "center",
              border: `1px solid ${brand.stone}`,
              bgcolor: key === "top" ? brand.paper : key === "heart" ? "rgba(221,213,202,0.22)" : "rgba(221,213,202,0.4)",
            }}
          >
            <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
              <Icon size={14} strokeWidth={1.5} color={brand.cognac} aria-hidden />
              <Eyebrow small tone="ink" component="span">
                {label} notes
              </Eyebrow>
              <Typography component="span" sx={{ fontSize: 11, color: brand.muted }}>
                · {hint}
              </Typography>
            </Box>
            <Typography sx={{ mt: 0.75, fontFamily: serif, fontSize: { xs: 19, md: 21 }, lineHeight: 1.35 }}>{notes.join(" · ")}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

const Story = ({ paragraphs }: { paragraphs: string[] }) => {
  const [open, setOpen] = useState(false);
  if (!paragraphs.length) return null;
  const shown = open ? paragraphs : paragraphs.slice(0, 1);
  return (
    <Box sx={{ mt: 6 }}>
      <Typography variant="h2" sx={{ fontSize: { xs: 28, md: 30 } }}>
        The story
      </Typography>
      {shown.map((p) => (
        <Typography key={p.slice(0, 40)} sx={{ mt: 2, maxWidth: 560, fontSize: 15, color: brand.muted, lineHeight: 1.8 }}>
          {p}
        </Typography>
      ))}
      {paragraphs.length > 1 ? (
        <Button variant="text" onClick={() => setOpen(!open)} sx={{ mt: 2, fontSize: 10, color: brand.cognac }} aria-expanded={open}>
          {open ? "Read less" : "Read more"}
        </Button>
      ) : null}
    </Box>
  );
};

const Profile = ({ fragrance }: { fragrance: Fragrance }) => {
  const chips = [fragrance.familyName, genderLabel(fragrance.gender), fragrance.concentration].filter(Boolean) as string[];
  const hasMeters = fragrance.longevity || fragrance.sillage;
  const hasFacts = fragrance.seasons.length || fragrance.bestWorn || fragrance.perfumer || fragrance.year;
  if (!chips.length && !hasMeters && !hasFacts) return null;

  return (
    <Box sx={{ border: `1px solid ${brand.stone}`, bgcolor: brand.paper, px: { xs: 3, md: 4 }, py: { xs: 3.5, md: 4 } }}>
      <Typography variant="h3" sx={{ fontSize: 26 }}>
        Scent profile
      </Typography>
      {chips.length ? (
        <Box sx={{ mt: 2, display: "flex", flexWrap: "wrap", gap: 1 }}>
          {chips.map((chip) => (
            <Box key={chip} sx={{ typography: "eyebrowSm", border: `1px solid ${brand.stone}`, px: 1.25, py: 0.75 }}>
              {chip}
            </Box>
          ))}
        </Box>
      ) : null}
      {hasMeters ? (
        <Box sx={{ mt: 3.5, pb: 3.5, borderBottom: `1px solid ${brand.stone}`, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}>
          {fragrance.longevity ? <Meter label="Longevity" value={fragrance.longevity} /> : <span />}
          {fragrance.sillage ? <Meter label="Sillage" value={fragrance.sillage} /> : <span />}
        </Box>
      ) : null}
      {hasFacts ? (
        <Box sx={{ mt: 3.5, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}>
          {fragrance.seasons.length ? (
            <Fact label="Season">
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
                {fragrance.seasons.map((season) => {
                  const Icon = SEASON_ICON[season.toLowerCase()] ?? LeafIcon;
                  return (
                    <Box key={season} sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
                      <Icon size={14} strokeWidth={1.5} color={brand.muted} /> {season}
                    </Box>
                  );
                })}
              </Box>
            </Fact>
          ) : null}
          {fragrance.bestWorn ? (
            <Fact label="Best worn">
              <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
                {/night/i.test(fragrance.bestWorn) && !/day/i.test(fragrance.bestWorn) ? (
                  <MoonIcon size={14} strokeWidth={1.5} color={brand.muted} />
                ) : (
                  <SunIcon size={14} strokeWidth={1.5} color={brand.muted} />
                )}
                {fragrance.bestWorn}
              </Box>
            </Fact>
          ) : null}
          {fragrance.perfumer ? <Fact label="Perfumer">{fragrance.perfumer}</Fact> : null}
          {fragrance.year ? <Fact label="Launched">{fragrance.year}</Fact> : null}
        </Box>
      ) : null}
    </Box>
  );
};

const Reviews = ({ summary }: { summary: ReviewSummary }) => {
  const [all, setAll] = useState(false);
  if (!summary.count) return null;
  const shown = all ? summary.reviews : summary.reviews.slice(0, 4);
  return (
    <Box component="section" aria-labelledby="reviews-title" sx={{ borderTop: `1px solid ${brand.stone}`, py: { xs: 8, md: 10 } }}>
      <Box sx={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 2, mb: 4 }}>
        <Box>
          <Eyebrow>Reviews</Eyebrow>
          <Typography id="reviews-title" variant="h2" sx={{ mt: 1.5, fontSize: { xs: 28, md: 34 } }}>
            What customers say
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Typography sx={{ fontFamily: serif, fontSize: 40, lineHeight: 1 }}>{summary.average.toFixed(1)}</Typography>
          <Box>
            <Stars value={summary.average} />
            <Typography variant="eyebrowSm" component="p" sx={{ color: brand.muted }}>
              {summary.count} review{summary.count === 1 ? "" : "s"}
            </Typography>
          </Box>
        </Box>
      </Box>
      {shown.map((review) => (
        <Box key={review.id} sx={{ py: 3, borderTop: `1px solid ${brand.stone}` }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <Eyebrow small tone="ink" component="span">
              {review.name}
            </Eyebrow>
            <Stars value={review.rating} />
            {review.date ? (
              <Typography component="span" sx={{ fontSize: 11, color: brand.muted }}>
                {new Date(review.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
              </Typography>
            ) : null}
          </Box>
          {review.comment ? <Typography sx={{ mt: 1.5, fontSize: 14, color: brand.muted }}>{review.comment}</Typography> : null}
        </Box>
      ))}
      {summary.reviews.length > 4 ? (
        <Button variant="outlined" onClick={() => setAll(!all)} sx={{ mt: 2 }}>
          {all ? "Show fewer" : `Show all ${summary.count}`}
        </Button>
      ) : null}
    </Box>
  );
};

export const FragranceClient = ({
  fragrance,
  reviews,
  similar,
  moreFromHouse,
  deliveryPolicy,
  returnPolicy,
}: {
  fragrance: Fragrance;
  reviews: ReviewSummary;
  similar: Fragrance[];
  moreFromHouse: Fragrance[];
  deliveryPolicy: string;
  returnPolicy: string;
}) => {
  const firstAvailable = fragrance.sizes.find((s) => s.stockStatus !== "OUT_OF_STOCK") ?? fragrance.sizes[0];
  const [sizeId, setSizeId] = useState(firstAvailable?.productId);
  const [quantity, setQuantity] = useState(1);
  const size = fragrance.sizes.find((s) => s.productId === sizeId) ?? firstAvailable;
  const { format } = useMoney();
  const addToBag = useAddToBag();
  const router = useRouter();
  const whatsapp = useWhatsApp();
  const setWhatsAppPage = useWhatsAppPage((s) => s.set);
  // The WhatsApp message (shared design with Zurie): the server's price for
  // the chosen size, the quantity and this page's link; the floating button
  // sends the same while this page is open.
  const whatsappText = useCallback(
    () =>
      size
        ? productMessage(
            {
              shopName: whatsapp.shopName,
              productName: fragrance.house ? `${fragrance.name} by ${fragrance.house.name}` : fragrance.name,
              variant: sizeText(size) || null,
              price: formatTzs(size.price),
              quantity,
              url: `${window.location.origin}/fragrance/${fragrance.slug}`,
            },
            WHATSAPP_LANGUAGE,
          )
        : null,
    [whatsapp.shopName, fragrance.name, fragrance.house, fragrance.slug, size, quantity],
  );
  const whatsappClick = useMemo(
    () => ({ productId: size ? Number(size.productId) || null : null, variantLabel: size?.label ?? null, quantity }),
    [size, quantity],
  );
  useEffect(() => {
    setWhatsAppPage(whatsappText(), whatsappClick, size ? { name: fragrance.name, price: size.price } : null);
    return () => setWhatsAppPage(null, null, null);
  }, [setWhatsAppPage, whatsappText, whatsappClick, fragrance.name, size]);
  useEffect(() => recordRecentlyViewed(fragrance.slug), [fragrance.slug]);
  const hydrated = useBagHydrated();
  const wished = useBagStore((s) => s.wishlist.includes(fragrance.slug));
  const toggleWishlist = useBagStore((s) => s.toggleWishlist);
  const notify = useUiStore((s) => s.notify);
  const soldOut = !size || size.stockStatus === "OUT_OF_STOCK";
  const subtitle = [fragrance.concentration, fragrance.familyName].filter(Boolean).join(" · ");

  const add = () => size && addToBag(fragrance, size, quantity);
  const buyNow = () => {
    if (!size) return;
    addToBag(fragrance, size, quantity, { open: false });
    router.push("/cart");
  };

  return (
    <>
      <Frame>
        <Box component="nav" aria-label="Breadcrumb" sx={{ pt: { xs: 3, md: 4 }, pb: { xs: 3, md: 5 }, fontSize: 12, color: brand.muted }}>
          {[
            { label: "Home", href: "/" },
            { label: "Shop", href: "/shop" },
            ...(fragrance.house ? [{ label: fragrance.house.name, href: `/houses/${fragrance.house.slug}` }] : []),
          ].map((crumb) => (
            <Box component="span" key={crumb.href}>
              <Box component={NextLink} href={crumb.href} sx={{ "&:hover": { color: brand.ink } }}>
                {crumb.label}
              </Box>
              <Box component="span" sx={{ mx: 1 }}>
                /
              </Box>
            </Box>
          ))}
          <Box component="span" aria-current="page" sx={{ color: brand.ink }}>
            {fragrance.name}
          </Box>
        </Box>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.05fr 1fr" }, gap: { xs: 4, md: 6, lg: 8 }, pb: { xs: 8, md: 10 } }}>
          <FragranceGallery images={fragrance.images} name={`${fragrance.name}${fragrance.house ? ` by ${fragrance.house.name}` : ""}`} />

          <Box sx={{ pt: { md: 1 } }}>
            {fragrance.house ? (
              <Box component={NextLink} href={`/houses/${fragrance.house.slug}`} sx={{ typography: "eyebrow", color: brand.cognac }}>
                {fragrance.house.name}
              </Box>
            ) : null}
            <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 40, md: 52 }, lineHeight: 1.05 }}>
              {fragrance.name}
            </Typography>
            {subtitle ? <Typography sx={{ mt: 1.5, fontSize: 14, color: brand.muted }}>{subtitle}</Typography> : null}
            {reviews.count ? (
              <Box component="a" href="#reviews-title" sx={{ mt: 1, display: "inline-flex", alignItems: "center", gap: 1, fontSize: 12, color: brand.muted }}>
                <Stars value={reviews.average} /> {reviews.average.toFixed(1)} · {reviews.count} review{reviews.count === 1 ? "" : "s"}
              </Box>
            ) : null}
            {fragrance.tagline ? (
              <Typography sx={{ mt: 3, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>{fragrance.tagline}</Typography>
            ) : null}

            {size ? (
              <Box sx={{ mt: 3.5, display: "flex", alignItems: "baseline", gap: 1.5 }}>
                <Typography sx={{ fontFamily: serif, fontSize: 32 }}>{format(size.price)}</Typography>
                {size.compareAt ? (
                  <Typography component="s" sx={{ color: brand.muted, fontSize: 15 }}>
                    {format(size.compareAt)}
                  </Typography>
                ) : null}
              </Box>
            ) : null}

            {fragrance.sizes.length ? (
              <Box sx={{ mt: 3.5 }}>
                <Eyebrow small tone="ink" sx={{ mb: 1.5 }} id="size-label">
                  Size
                </Eyebrow>
                <Box
                  role="radiogroup"
                  aria-labelledby="size-label"
                  sx={{
                    display: "grid",
                    gridTemplateColumns: {
                      xs: `repeat(${Math.min(fragrance.sizes.length, 2)}, 1fr)`,
                      sm: `repeat(${Math.min(fragrance.sizes.length, 3)}, 1fr)`,
                    },
                    gap: 1.25,
                  }}
                >
                  {fragrance.sizes.map((option) => {
                    const selected = option.productId === size?.productId;
                    const out = option.stockStatus === "OUT_OF_STOCK";
                    return (
                      <ButtonBase
                        key={option.productId}
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setSizeId(option.productId);
                          setQuantity(1);
                        }}
                        sx={{
                          display: "block",
                          textAlign: "left",
                          px: 2,
                          py: 1.75,
                          border: `1px solid ${selected ? brand.ink : brand.stone}`,
                          bgcolor: selected ? brand.ink : brand.paper,
                          color: selected ? brand.ivory : brand.ink,
                          opacity: out && !selected ? 0.55 : 1,
                          "&:hover": { borderColor: brand.ink },
                        }}
                      >
                        {sizeText(option) ? <Box sx={{ fontSize: 14 }}>{option.label}</Box> : null}
                        <Box sx={{ fontSize: 14, mt: 0.5 }}>
                          {format(option.price)}
                          {option.compareAt ? (
                            <Box component="s" sx={{ ml: 1, fontSize: 12, opacity: 0.7 }}>
                              {format(option.compareAt)}
                            </Box>
                          ) : null}
                        </Box>
                        <Box sx={{ typography: "eyebrowSm", mt: 0.75, opacity: 0.8 }}>{stockText(option)}</Box>
                      </ButtonBase>
                    );
                  })}
                </Box>
              </Box>
            ) : null}

            {size ? (
              <Box sx={{ mt: 2.5, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, typography: "eyebrowSm", color: soldOut ? brand.muted : brand.success }}>
                  <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: soldOut ? brand.muted : brand.success }} />
                  {stockText(size)}
                </Box>
                <QuantityStepper value={quantity} onChange={setQuantity} max={MAX_QUANTITY} />
              </Box>
            ) : null}

            <Box sx={{ mt: 3, display: "grid", gap: 1.25 }}>
              <Button variant="contained" fullWidth disabled={soldOut} onClick={add}>
                {soldOut ? "Sold out" : "Add to bag"}
              </Button>
              {!soldOut ? (
                <Button variant="outlined" fullWidth onClick={buyNow}>
                  Buy now
                </Button>
              ) : null}
            </Box>

            <Box sx={{ mt: 2.5, display: "flex", justifyContent: "center" }}>
              <ButtonBase
                onClick={() => {
                  const added = toggleWishlist(fragrance.slug);
                  notify(added ? "Saved to wishlist" : "Removed from wishlist", fragrance.name);
                }}
                aria-pressed={hydrated && wished}
                sx={{ gap: 1, typography: "eyebrowSm", color: brand.muted, "&:hover": { color: brand.ink } }}
              >
                <HeartIcon size={14} strokeWidth={1.5} fill={hydrated && wished ? brand.cognac : "none"} color={hydrated && wished ? brand.cognac : "currentColor"} />
                {hydrated && wished ? "Saved to wishlist" : "Save to wishlist"}
              </ButtonBase>
            </Box>

            {whatsapp.number && size ? (
              <ButtonBase
                onClick={() =>
                  whatsapp.open(whatsappText() ?? "", whatsappClick, { name: fragrance.name, price: size.price })
                }
                aria-label={`${WHATSAPP_WORDS[WHATSAPP_LANGUAGE].productButton}: ${fragrance.name}`}
                sx={{ mt: 3, display: "inline-flex", alignItems: "center", gap: 1, typography: "eyebrowSm", color: brand.cognac, "&:hover": { color: brand.ink } }}
              >
                <WhatsAppIcon size={14} strokeWidth={1.5} aria-hidden /> {WHATSAPP_WORDS[WHATSAPP_LANGUAGE].productButton}
              </ButtonBase>
            ) : null}

            {deliveryPolicy ? (
              <Typography sx={{ mt: 3, pt: 3, borderTop: `1px solid ${brand.stone}`, fontSize: 13, color: brand.muted, lineHeight: 1.8 }}>
                {deliveryPolicy.split(/\n+/)[0]}
                <br />
                Sealed box, and our guarantee that every bottle is authentic.
              </Typography>
            ) : null}
          </Box>
        </Box>

        <Box sx={{ borderTop: `1px solid ${brand.stone}`, pt: { xs: 6, md: 8 }, display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.2fr 1fr" }, gap: { xs: 6, md: 8 } }}>
          <Reveal>
            <Pyramid fragrance={fragrance} />
            <Story paragraphs={fragrance.story} />
          </Reveal>
          <Reveal>
            <Profile fragrance={fragrance} />
          </Reveal>
        </Box>

        <Box sx={{ mt: { xs: 6, md: 8 }, borderTop: `1px solid ${brand.stone}` }}>
          {[
            { title: "Delivery", body: deliveryPolicy },
            { title: "Returns", body: returnPolicy },
            {
              title: "Authenticity",
              body: "Every bottle is bought from the house or its appointed distributor and arrives in its original sealed box, with the manufacturer's batch code intact.",
            },
          ]
            .filter((item) => item.body)
            .map((item) => (
              <Accordion key={item.title}>
                <AccordionSummary expandIcon={<ChevronDownIcon size={16} strokeWidth={1.5} />}>
                  <Typography sx={{ fontFamily: serif, fontSize: 15, letterSpacing: "0.18em", textTransform: "uppercase" }}>
                    {item.title}
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  {item.body.split(/\n+/).map((p) => (
                    <Typography key={p.slice(0, 30)} sx={{ fontSize: 14, color: brand.muted, lineHeight: 1.8, maxWidth: 720, mb: 1 }}>
                      {p}
                    </Typography>
                  ))}
                </AccordionDetails>
              </Accordion>
            ))}
        </Box>

        <Box sx={{ mt: { xs: 4, md: 6 } }}>
          <Reveal>
            <Reviews summary={reviews} />
          </Reveal>
        </Box>

        {similar.length ? (
          <Box component="section" sx={{ borderTop: `1px solid ${brand.stone}`, py: { xs: 8, md: 10 } }}>
            <Reveal>
              <SectionHeading
                title="You may also like"
                action={fragrance.family ? <ActionLink href={`/shop?family=${fragrance.family}`}>All {fragrance.familyName}</ActionLink> : undefined}
              />
            </Reveal>
            <ProductRowGrid fragrances={similar} />
          </Box>
        ) : null}

        {moreFromHouse.length && fragrance.house ? (
          <Box component="section" sx={{ borderTop: `1px solid ${brand.stone}`, py: { xs: 8, md: 10 } }}>
            <Reveal>
              <SectionHeading
                title={`More from ${fragrance.house.name}`}
                action={<ActionLink href={`/houses/${fragrance.house.slug}`}>The house</ActionLink>}
              />
            </Reveal>
            <ProductRowGrid fragrances={moreFromHouse} />
          </Box>
        ) : null}

        <RecentlyViewed exclude={fragrance.slug} />
      </Frame>

      {size ? (
        <Box
          sx={{
            display: { xs: "flex", md: "none" },
            position: "sticky",
            bottom: 0,
            zIndex: 20,
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
            px: 2.5,
            py: 1.5,
            bgcolor: "rgba(246,242,236,0.96)",
            borderTop: `1px solid ${brand.stone}`,
            backdropFilter: "blur(8px)",
          }}
        >
          <Box>
            <Eyebrow small tone="muted">
              {[sizeText(size), stockText(size)].filter(Boolean).join(" · ")}
            </Eyebrow>
            <Typography sx={{ fontFamily: serif, fontSize: 22, lineHeight: 1.2 }}>{format(size.price)}</Typography>
          </Box>
          <Button variant="contained" disabled={soldOut} onClick={add} sx={{ minHeight: 44, px: 3 }}>
            {soldOut ? "Sold out" : "Add to bag"}
          </Button>
        </Box>
      ) : null}
    </>
  );
};

const ProductRowGrid = ({ fragrances }: { fragrances: Fragrance[] }) => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", lg: "repeat(4, minmax(0,1fr))" },
      gap: { xs: "40px 16px", md: "40px 24px" },
    }}
  >
    {fragrances.map((f) => (
      <ProductCard key={f.slug} fragrance={f} />
    ))}
  </Box>
);
