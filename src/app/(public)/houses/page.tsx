import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { StaggerItem } from "@/components/motion";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { housesBySegment } from "@/features/catalog/house";
import { UNGROUPED_HOUSES } from "@/features/catalog/query";
import type { House } from "@/features/catalog/types";
import { buildMetadata } from "@/lib/metadata";
import { getHouses } from "@/services/catalog/catalog.service";
import { brand } from "@/theme/tokens";

export const dynamic = "force-dynamic";

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    title: "The houses",
    description: "The perfume houses Exclusif carries, niche and designer, from Paris to Kyoto.",
    path: "/houses",
  });

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

export default async function HousesPage() {
  const houses = (await getHouses())
    .filter((h) => h.fragranceCount > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
  const letters = new Set(houses.map((h) => h.name[0]?.toUpperCase()));
  const firstOf = new Map<string, string>();
  for (const h of houses) {
    const letter = h.name[0]?.toUpperCase();
    if (letter && !firstOf.has(letter)) firstOf.set(letter, h.slug);
  }
  const count = NUMBER_WORDS[houses.length] ?? String(houses.length);
  // Under each segment the business named ("Niche", "Designer"), when it has any.
  const sections = housesBySegment(houses, UNGROUPED_HOUSES);
  const firstThree = sections.flatMap((section) => section.houses).slice(0, 3).map((h) => h.slug);
  // Not "independent": designer houses sit here too. The groups the business set name the mix.
  const segmentNames = sections.flatMap((section) => (section.title && section.title !== UNGROUPED_HOUSES ? [section.title] : []));
  const mix =
    segmentNames.length > 1 ? `${segmentNames.slice(0, -1).join(", ")} and ${segmentNames[segmentNames.length - 1]}` : null;

  const card = (house: House) => {
    const position = firstThree.indexOf(house.slug);
    return (
      <StaggerItem key={house.slug}>
        <Box
          id={house.slug}
          component={NextLink}
          href={`/houses/${house.slug}`}
          sx={{ scrollMarginTop: 120, display: "block", "&:hover img": { transform: "scale(1.04)" }, "&:hover .house-name": { color: brand.cognac } }}
        >
          <Box sx={{ position: "relative", aspectRatio: "4 / 5", overflow: "hidden", bgcolor: "rgba(221,213,202,0.4)" }}>
            {house.imageUrl ? (
              <Image
                src={house.imageUrl}
                alt={house.name}
                fill
                sizes="(min-width: 1200px) 33vw, (min-width: 600px) 50vw, 100vw"
                // The first photo is the largest thing on a phone's first screen.
                priority={position === 0}
                fetchPriority={position === 0 ? "high" : undefined}
                loading={position > 0 ? "eager" : undefined}
                style={{ objectFit: "cover", transition: "transform .9s cubic-bezier(0.22,1,0.36,1)" }}
              />
            ) : null}
          </Box>
          <Box sx={{ mt: 2.5, display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 2 }}>
            <Typography className="house-name" sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 24, lineHeight: 1.2 }}>
              {house.name}
            </Typography>
            <Eyebrow small tone="muted" component="span" sx={{ flexShrink: 0 }}>
              {house.fragranceCount} fragrance{house.fragranceCount === 1 ? "" : "s"}
            </Eyebrow>
          </Box>
          {house.country || house.founded ? (
            <Eyebrow small tone="muted" sx={{ mt: 0.75 }}>
              {[house.country, house.founded].filter(Boolean).join(" · ")}
            </Eyebrow>
          ) : null}
        </Box>
      </StaggerItem>
    );
  };
  const grid = { display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(3, 1fr)" }, gap: { xs: 5, md: "56px 24px" } };

  return (
    <>
      <Frame sx={{ pt: { xs: 6, md: 9 }, pb: { xs: 5, md: 6 } }}>
        <Eyebrow>The houses</Eyebrow>
        <Typography variant="h1" sx={{ mt: 2, maxWidth: 640, fontSize: { xs: 42, md: 58 }, lineHeight: 1.03 }}>
          {count} perfume house{houses.length === 1 ? "" : "s"}, one edit.
        </Typography>
        <Typography sx={{ mt: 3, maxWidth: 560, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>
          {mix
            ? `${mix} houses side by side, each chosen for a distinct point of view — nothing is filler.`
            : "Each house here was chosen for a distinct point of view — nothing overlaps, nothing is filler."}
        </Typography>
      </Frame>

      <Box component="nav" aria-label="Houses A to Z" sx={{ borderBlock: `1px solid ${brand.stone}` }}>
        {/* Each letter a 24px square at least, so a thumb finds it (WCAG target size). */}
        <Frame sx={{ display: "flex", flexWrap: "wrap", gap: { xs: 0, md: 0.5 }, py: 1.5, "& > *": { display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 24, minHeight: 24 } }}>
          {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) =>
            letters.has(letter) ? (
              <Box key={letter} component="a" href={`#${firstOf.get(letter)}`} sx={{ fontSize: 11, color: brand.ink, "&:hover": { color: brand.cognac } }}>
                {letter}
              </Box>
            ) : (
              <Box key={letter} component="span" aria-hidden sx={{ fontSize: 11, color: brand.stone }}>
                {letter}
              </Box>
            ),
          )}
        </Frame>
      </Box>

      <Frame sx={{ py: { xs: 6, md: 8 } }}>
        {sections.map((section, index) =>
          section.title === null ? (
            <Box key="all" sx={grid}>
              {section.houses.map(card)}
            </Box>
          ) : (
            <Box key={section.title} component="section" aria-label={section.title} sx={{ mt: index ? { xs: 8, md: 11 } : 0 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  gap: 2,
                  mb: { xs: 3, md: 4 },
                  pb: 1.5,
                  borderBottom: `1px solid ${brand.stone}`,
                }}
              >
                <Typography component="h2" sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: { xs: 30, md: 38 }, lineHeight: 1.1 }}>
                  {section.title}
                </Typography>
                <Eyebrow small tone="muted" component="span" sx={{ flexShrink: 0 }}>
                  {section.houses.length} house{section.houses.length === 1 ? "" : "s"}
                </Eyebrow>
              </Box>
              <Box sx={grid}>{section.houses.map(card)}</Box>
            </Box>
          ),
        )}
      </Frame>
    </>
  );
}
