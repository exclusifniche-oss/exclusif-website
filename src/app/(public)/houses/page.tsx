import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { StaggerItem } from "@/components/motion";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { buildMetadata } from "@/lib/metadata";
import { getHouses } from "@/services/catalog/catalog.service";
import { brand } from "@/theme/tokens";

export const dynamic = "force-dynamic";

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    title: "The houses",
    description: "The independent perfume houses Exclusif carries, from Paris to Kyoto.",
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

  return (
    <>
      <Frame sx={{ pt: { xs: 6, md: 9 }, pb: { xs: 5, md: 6 } }}>
        <Eyebrow>The houses</Eyebrow>
        <Typography variant="h1" sx={{ mt: 2, maxWidth: 640, fontSize: { xs: 42, md: 58 }, lineHeight: 1.03 }}>
          {count} independent house{houses.length === 1 ? "" : "s"}, one edit.
        </Typography>
        <Typography sx={{ mt: 3, maxWidth: 560, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>
          We work with perfumers who still compose by hand and bottle in small batches. Each house here was chosen
          for a distinct point of view — nothing overlaps, nothing is filler.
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
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(3, 1fr)" }, gap: { xs: 5, md: "56px 24px" } }}>
          {houses.map((house, index) => (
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
                      priority={index === 0}
                      fetchPriority={index === 0 ? "high" : undefined}
                      loading={index > 0 && index < 3 ? "eager" : undefined}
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
          ))}
        </Box>
      </Frame>
    </>
  );
}
