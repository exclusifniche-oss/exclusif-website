"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useRef } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { NewsletterForm } from "@/components/newsletter-form";
import { ProductCard } from "@/components/product-card";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  PackageIcon,
  ShieldIcon,
  TruckIcon,
  WhatsAppIcon,
} from "@/components/ui/icons";
import { ActionLink, Eyebrow, Frame, SectionHeading } from "@/components/ui/primitives";
import type { ScentFamily } from "@/features/catalog/families";
import type { Fragrance, House } from "@/features/catalog/types";
import { useSiteSettings } from "@/providers/settings-provider";
import { whatsappLink } from "@/utils/whatsapp";
import { alpha, brand, easeCss } from "@/theme/tokens";

const serif = "var(--font-cormorant), serif";

/* ── Hero ─────────────────────────────────────────────────────────────── */

export const HomeHero = ({
  heading,
  subheading,
  ctaText,
  ctaUrl,
  imageUrl,
  stats,
  spotlight,
}: {
  heading: string;
  subheading: string;
  ctaText: string;
  ctaUrl: string;
  imageUrl: string;
  stats: string[];
  spotlight: { label: string; href: string } | null;
}) => (
  <Box component="section" sx={{ borderBottom: `1px solid ${alpha.stone70}` }}>
    <Frame sx={{ textAlign: "center", pt: { xs: 7, md: 12 }, pb: { xs: 5, md: 7 } }}>
      <Reveal>
        <Eyebrow>Niche & designer · Dar&nbsp;es&nbsp;Salaam</Eyebrow>
        <Typography
          variant="h1"
          sx={{
            mx: "auto",
            mt: 3,
            maxWidth: 900,
            fontSize: "clamp(2.6rem, 7.4vw, 5.5rem)",
            lineHeight: 0.97,
          }}
        >
          {heading}
        </Typography>
        {subheading ? (
          <Typography
            sx={{ mx: "auto", mt: 3, maxWidth: 576, fontSize: { xs: 15, md: 16 }, color: brand.muted, lineHeight: 1.7 }}
          >
            {subheading}
          </Typography>
        ) : null}
        <Box
          sx={{
            mt: 4.5,
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: "center",
            justifyContent: "center",
            gap: 1.5,
          }}
        >
          <Button variant="contained" component={NextLink} href={ctaUrl} sx={{ width: { xs: "100%", sm: "auto" } }}>
            {ctaText}
          </Button>
          <Button variant="outlined" component={NextLink} href="/houses" sx={{ width: { xs: "100%", sm: "auto" } }}>
            Discover the houses
          </Button>
        </Box>
        {stats.length ? (
          <Box
            sx={{
              mt: 5,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "center",
              columnGap: 3,
              rowGap: 1,
              fontSize: 10,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: brand.muted,
            }}
          >
            {stats.map((stat, i) => (
              <Box key={stat} sx={{ display: "flex", alignItems: "center", gap: 3 }}>
                {i > 0 ? (
                  <Box component="span" sx={{ display: { xs: "none", sm: "block" }, width: "1px", height: 12, bgcolor: brand.stone }} />
                ) : null}
                <span>{stat}</span>
              </Box>
            ))}
          </Box>
        ) : null}
      </Reveal>
    </Frame>
    <Box sx={{ position: "relative", height: { xs: "46vh", md: "64vh" }, minHeight: 280, overflow: "hidden" }}>
      <Image src={imageUrl} alt={heading} fill priority fetchPriority="high" sizes="100vw" style={{ objectFit: "cover" }} />
      {spotlight ? (
        <Box
          component={NextLink}
          href={spotlight.href}
          sx={{
            position: "absolute",
            left: { md: 32 },
            bottom: { md: 32 },
            display: { xs: "none", md: "flex" },
            alignItems: "center",
            gap: 1.5,
            bgcolor: alpha.ivory90,
            px: 2,
            py: 1.5,
            "&:hover": { bgcolor: brand.ivory },
          }}
        >
          <Eyebrow small tone="muted" component="span">
            {spotlight.label}
          </Eyebrow>
          <ArrowRightIcon size={16} strokeWidth={1.5} />
        </Box>
      ) : null}
    </Box>
  </Box>
);

/* ── The houses we carry ─────────────────────────────────────────────── */

export const HousesStrip = ({ houses }: { houses: House[] }) => (
  <Box component="section" sx={{ borderBottom: `1px solid ${alpha.stone70}`, py: { xs: 4, md: 5 } }}>
    <Frame>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Eyebrow small tone="muted">
          The houses we carry
        </Eyebrow>
        <Box
          component={NextLink}
          href="/houses"
          sx={{ display: { xs: "none", sm: "block" }, typography: "eyebrowSm", color: brand.cognac }}
        >
          View all
        </Box>
      </Box>
    </Frame>
    <Box
      sx={{
        mt: 3,
        display: "flex",
        alignItems: "center",
        justifyContent: { md: "center" },
        overflowX: "auto",
        scrollSnapType: "x mandatory",
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
        "&:hover a": { opacity: 0.35 },
        "& a:hover": { opacity: 1 },
      }}
    >
      {houses.map((house, i) => (
        <Box key={house.slug} sx={{ display: "flex", alignItems: "center", flexShrink: 0, scrollSnapAlign: "start" }}>
          {i > 0 ? <Box sx={{ width: "1px", height: 16, bgcolor: brand.stone, mx: { xs: 2.5, md: 4 } }} /> : <Box sx={{ width: { xs: 20, md: 32 } }} />}
          <Box
            component={NextLink}
            href={`/houses/${house.slug}`}
            sx={{
              whiteSpace: "nowrap",
              fontFamily: serif,
              fontSize: { xs: 18, md: 20 },
              textTransform: "uppercase",
              letterSpacing: "0.22em",
              transition: `opacity .5s ${easeCss}`,
            }}
          >
            {house.name}
          </Box>
        </Box>
      ))}
      <Box sx={{ width: { xs: 20, md: 32 }, flexShrink: 0 }} />
    </Box>
  </Box>
);

/* ── Product rows ─────────────────────────────────────────────────────── */

export const ProductRow = ({
  eyebrow,
  title,
  action,
  fragrances,
}: {
  eyebrow: string;
  title: string;
  action: { label: string; href: string };
  fragrances: Fragrance[];
}) => (
  <Frame component="section" sx={{ py: { xs: 8, md: 12 } }}>
    <Reveal>
      <SectionHeading eyebrow={eyebrow} title={title} action={<ActionLink href={action.href}>{action.label}</ActionLink>} />
    </Reveal>
    <Stagger>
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
    </Stagger>
  </Frame>
);

export const BestsellerCarousel = ({ fragrances }: { fragrances: Fragrance[] }) => {
  const track = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };
  const arrow = {
    width: 40,
    height: 40,
    border: `1px solid ${brand.stone}`,
    "&:hover": { borderColor: brand.ink, bgcolor: brand.ink, color: brand.ivory },
  } as const;

  return (
    <Frame component="section" sx={{ py: { xs: 8, md: 12 } }}>
      <Reveal>
        <SectionHeading
          eyebrow="Bestsellers"
          title="What Tanzania is wearing"
          action={<ActionLink href="/shop?collection=bestsellers">All bestsellers</ActionLink>}
        />
      </Reveal>
      <Box sx={{ display: { xs: "none", md: "flex" }, justifyContent: "flex-end", gap: 1, mb: 2.5 }}>
        <ButtonBase aria-label="Previous" onClick={() => scroll(-1)} sx={arrow}>
          <ArrowLeftIcon size={16} strokeWidth={1.5} />
        </ButtonBase>
        <ButtonBase aria-label="Next" onClick={() => scroll(1)} sx={arrow}>
          <ArrowRightIcon size={16} strokeWidth={1.5} />
        </ButtonBase>
      </Box>
      <Box
        ref={track}
        sx={{
          display: "flex",
          gap: { xs: 2, md: 3 },
          overflowX: "auto",
          scrollSnapType: "x mandatory",
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
          mx: { xs: -2.5, md: 0 },
          px: { xs: 2.5, md: 0 },
          pb: 1,
        }}
      >
        {fragrances.map((f) => (
          <Box
            key={f.slug}
            sx={{
              flexShrink: 0,
              scrollSnapAlign: "start",
              width: { xs: "68%", sm: "44%", lg: "calc(25% - 18px)" },
            }}
          >
            <ProductCard fragrance={f} sizes="(min-width: 1200px) 25vw, 60vw" />
          </Box>
        ))}
      </Box>
    </Frame>
  );
};

/* ── Scent families ──────────────────────────────────────────────────── */

export const FamilyGrid = ({ families }: { families: Array<ScentFamily & { count: number }> }) => (
  <Box
    component="section"
    sx={{ borderBlock: `1px solid ${alpha.stone70}`, bgcolor: "rgba(255,255,255,0.5)", py: { xs: 8, md: 12 } }}
  >
    <Frame>
      <Reveal>
        <SectionHeading eyebrow="Scent families" title="Shop by scent family" align="center" />
      </Reveal>
      <Stagger>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" },
            gap: { xs: "32px 16px", md: "32px 24px" },
          }}
        >
          {families.map((family) => (
            <StaggerItem key={family.slug}>
              <Box
                component={NextLink}
                href={`/shop?family=${family.slug}`}
                sx={{
                  display: "block",
                  "&:hover img": { transform: "scale(1.04)" },
                  "&:hover .family-name": { color: brand.cognac },
                }}
              >
                <Box sx={{ position: "relative", aspectRatio: "1", overflow: "hidden", bgcolor: "rgba(221,213,202,0.4)" }}>
                  <Image
                    src={family.image}
                    alt={`${family.name} fragrances`}
                    fill
                    sizes="(min-width: 900px) 25vw, 50vw"
                    style={{ objectFit: "cover", transition: `transform .9s ${easeCss}` }}
                  />
                </Box>
                <Box sx={{ mt: 2, display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
                  <Typography className="family-name" sx={{ fontFamily: serif, fontSize: 21, transition: `color .4s ${easeCss}` }}>
                    {family.name}
                  </Typography>
                  <Typography sx={{ fontSize: 10, letterSpacing: "0.18em", color: brand.muted }}>{family.count}</Typography>
                </Box>
                <Typography sx={{ mt: 0.5, fontSize: 12, color: brand.muted }}>{family.blurb}</Typography>
              </Box>
            </StaggerItem>
          ))}
        </Box>
      </Stagger>
    </Frame>
  </Box>
);

/* ── Featured house ──────────────────────────────────────────────────── */

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

export const FeaturedHouse = ({ house, signature }: { house: House; signature: string | null }) => {
  const count = NUMBER_WORDS[house.fragranceCount] ?? String(house.fragranceCount);
  return (
    <Box component="section" sx={{ borderBlock: `1px solid ${alpha.stone70}`, bgcolor: brand.paper }}>
      <Box sx={{ mx: "auto", maxWidth: 1440, display: "grid", gridTemplateColumns: { md: "1fr 1fr" } }}>
        <Box
          sx={{
            position: "relative",
            aspectRatio: { xs: "4 / 5", md: "auto" },
            minHeight: { md: 540, lg: 620 },
            bgcolor: "rgba(221,213,202,0.4)",
            overflow: "hidden",
          }}
        >
          {house.imageUrl ? (
            <Image src={house.imageUrl} alt={house.name} fill sizes="(min-width: 900px) 50vw, 100vw" style={{ objectFit: "cover" }} />
          ) : null}
        </Box>
        <Box sx={{ display: "flex", flexDirection: "column", justifyContent: "center", px: { xs: 2.5, md: 5, lg: 8 }, py: { xs: 7, md: 8, lg: 10 } }}>
          <Reveal>
            <Eyebrow>Featured house</Eyebrow>
            <Typography variant="h2" sx={{ mt: 2, fontSize: { xs: 36, md: 40, lg: 52 }, lineHeight: 1.1 }}>
              {house.name}
            </Typography>
            {house.country || house.founded ? (
              <Typography sx={{ mt: 1, fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", color: brand.muted }}>
                {[house.country, house.founded ? `Founded ${house.founded}` : null].filter(Boolean).join(" · ")}
              </Typography>
            ) : null}
            {house.summary ? (
              <Typography sx={{ mt: 3, maxWidth: 448, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>{house.summary}</Typography>
            ) : null}
            <Typography sx={{ mt: 2, maxWidth: 448, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>
              {count} fragrance{house.fragranceCount === 1 ? " is" : "s are"} currently at the counter
              {signature ? `, including the house’s most-worn composition, ${signature}.` : "."}
            </Typography>
            <Button variant="outlined" component={NextLink} href={`/houses/${house.slug}`} sx={{ mt: 4.5 }}>
              Explore {house.name}
            </Button>
          </Reveal>
        </Box>
      </Box>
    </Box>
  );
};

/* ── Our promise (dark band) ─────────────────────────────────────────── */

const PROMISES = [
  {
    icon: ShieldIcon,
    title: "Authenticity guaranteed",
    body: "Sourced directly from each house or its appointed distributor. Never decanted, never diluted.",
  },
  {
    icon: PackageIcon,
    title: "Stored correctly",
    body: "Kept cool, dark and upright in Dar es Salaam. Boxed and sealed until the moment it is packed.",
  },
  {
    icon: TruckIcon,
    title: "Delivered across Tanzania",
    body: "In Dar es Salaam and by courier to other regions — the time and cost confirmed when we call.",
  },
];

export const PromiseBand = () => (
  <Box component="section" sx={{ bgcolor: brand.ink, color: brand.ivory, py: { xs: 8, md: 12 } }}>
    <Frame>
      <Reveal>
        <Box sx={{ maxWidth: 672 }}>
          <Eyebrow tone="light">Our promise</Eyebrow>
          <Typography variant="h2" sx={{ mt: 2, fontSize: { xs: 36, md: 52 }, lineHeight: 1.08 }}>
            100% authentic. Sourced with care.
          </Typography>
        </Box>
      </Reveal>
      <Box
        sx={{
          mt: 6,
          pt: 5,
          borderTop: `1px solid ${alpha.ivory15}`,
          display: "grid",
          gridTemplateColumns: { md: "repeat(3, 1fr)" },
          gap: { xs: 5, md: 4 },
        }}
      >
        {PROMISES.map(({ icon: Icon, title, body }) => (
          <Reveal key={title}>
            <Icon size={24} strokeWidth={1.5} color={brand.cognacLight} />
            <Typography sx={{ mt: 2.5, fontFamily: serif, fontSize: 24 }}>{title}</Typography>
            <Typography sx={{ mt: 1, fontSize: 14, lineHeight: 1.7, color: alpha.ivory70 }}>{body}</Typography>
          </Reveal>
        ))}
      </Box>
      <Box sx={{ mt: 6 }}>
        <ActionLink href="/authenticity" tone="light">
          Read our authenticity promise <ArrowRightIcon size={14} strokeWidth={1.5} />
        </ActionLink>
      </Box>
    </Frame>
  </Box>
);

/* ── Advisor + newsletter ────────────────────────────────────────────── */

export const AdvisorBand = () => {
  const { whatsappNumber } = useSiteSettings();
  if (!whatsappNumber) return null;
  return (
    <Frame component="section" sx={{ py: { xs: 8, md: 10 } }}>
      <Reveal>
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            alignItems: { xs: "flex-start", md: "center" },
            justifyContent: "space-between",
            gap: 4,
            border: `1px solid ${brand.stone}`,
            bgcolor: brand.paper,
            px: { xs: 3, md: 7 },
            py: { xs: 5, md: 7 },
          }}
        >
          <Box sx={{ maxWidth: 576 }}>
            <Eyebrow>Advisor</Eyebrow>
            <Typography variant="h2" sx={{ mt: 1.5, fontSize: { xs: 30, md: 40 }, lineHeight: 1.15 }}>
              Not sure where to start?
            </Typography>
            <Typography sx={{ mt: 1.5, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>
              Tell us what you already wear, or what you would like to smell like. We will suggest two or three
              fragrances worth trying.
            </Typography>
          </Box>
          <Button
            variant="contained"
            component="a"
            href={whatsappLink(whatsappNumber, "Hello Exclusif, I would like some advice on a fragrance.")}
            target="_blank"
            rel="noreferrer"
            startIcon={<WhatsAppIcon size={16} strokeWidth={1.5} />}
            sx={{ width: { xs: "100%", md: "auto" }, flexShrink: 0 }}
          >
            Chat with a fragrance advisor
          </Button>
        </Box>
      </Reveal>
    </Frame>
  );
};

export const NewsletterBand = () => (
  <Box component="section" sx={{ borderTop: `1px solid ${alpha.stone70}`, py: { xs: 8, md: 12 } }}>
    <Box sx={{ mx: "auto", maxWidth: 576, px: 2.5, textAlign: "center" }}>
      <Reveal>
        <Eyebrow>Newsletter</Eyebrow>
        <Typography variant="h2" sx={{ mt: 2, fontSize: { xs: 36, md: 44 }, lineHeight: 1.15 }}>
          Be the first to know about new arrivals
        </Typography>
        <Typography sx={{ mt: 2, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>
          One quiet letter a month: new houses, limited batches, and the occasional note on how to wear them.
        </Typography>
        <NewsletterForm variant="light" />
      </Reveal>
    </Box>
  </Box>
);
