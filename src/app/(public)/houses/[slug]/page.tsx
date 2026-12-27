import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { ActionLink, Eyebrow, Frame } from "@/components/ui/primitives";
import { parseShopQuery, runShopQuery, shopFacets } from "@/features/catalog/query";
import { ShopClient } from "@/features/shop/shop-client";
import { JsonLd } from "@/components/json-ld";
import { buildMetadata } from "@/lib/metadata";
import { getRequestOrigin } from "@/lib/site-origin";
import { breadcrumbLd } from "@/lib/structured-data";
import { getCatalog, getHouse } from "@/services/catalog/catalog.service";
import { brand } from "@/theme/tokens";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const house = await getHouse((await params).slug);
  if (!house) return { title: "Not found" };
  return buildMetadata({
    title: house.name,
    description: house.summary || `Fragrances by ${house.name}, the perfume house, in stock now.`,
    imageAlt: house.name,
    path: `/houses/${house.slug}`,
    image: house.imageUrl,
  });
}

export default async function HousePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const house = await getHouse(slug);
  if (!house) notFound();

  const [{ fragrances }, origin] = await Promise.all([getCatalog(), getRequestOrigin()]);
  const own = fragrances.filter((f) => f.house?.id === house.id);
  const query = { ...parseShopQuery(await searchParams), houses: [house.slug] };
  // Every match goes to the browser; ShopClient reveals them as the visitor scrolls.
  const { items, total } = runShopQuery(own, { ...query, limit: Math.max(own.length, query.limit) });
  const facets = shopFacets(own, [house]);
  const facts = [
    { label: "Country", value: house.country },
    { label: "Founded", value: house.founded },
    { label: "Fragrances here", value: house.fragranceCount },
  ].filter((f) => f.value);

  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Houses", path: "/houses" },
    { name: house.name, path: `/houses/${house.slug}` },
  ];

  return (
    <>
      <JsonLd data={breadcrumbLd(crumbs, origin)} />
      {/*
        The house's own photo is a 4:5 portrait of a bottle: shown whole
        (contain) beside the title on ivory, never stretched under it — a
        full-width cover cropped it and laid the name over the label
        (2026-12-27). Phones: the bottle, then the title.
      */}
      <Box component="section" aria-labelledby="house-title" sx={{ bgcolor: brand.ivory, borderBottom: `1px solid ${brand.stone}` }}>
        <Frame>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: house.imageUrl ? "1fr 1fr" : "1fr" },
              alignItems: "center",
              gap: { xs: 3, md: 8 },
              py: { xs: 4, md: 6 },
              minHeight: { md: 488 },
            }}
          >
            {house.imageUrl ? (
              <Box sx={{ position: "relative", order: { xs: 0, md: 1 }, height: { xs: 320, md: 440 } }}>
                <Image
                  src={house.imageUrl}
                  alt={house.name}
                  fill
                  priority
                  sizes="(min-width: 900px) 50vw, 100vw"
                  // A studio shot's white melts into the ivory instead of boxing the bottle.
                  style={{ objectFit: "contain", mixBlendMode: "multiply" }}
                />
              </Box>
            ) : null}
            <Box sx={{ order: { xs: 1, md: 0 }, textAlign: { xs: "center", md: "left" } }}>
              <Eyebrow small sx={{ color: brand.muted }}>
                The house
              </Eyebrow>
              <Typography id="house-title" variant="h1" sx={{ mt: 2, fontSize: { xs: 44, md: 64 }, lineHeight: 1, color: brand.ink }}>
                {house.name}
              </Typography>
              {house.country || house.founded ? (
                <Eyebrow small sx={{ mt: 2, color: brand.muted }}>
                  {[house.country, house.founded ? `Founded ${house.founded}` : null].filter(Boolean).join(" · ")}
                </Eyebrow>
              ) : null}
            </Box>
          </Box>
        </Frame>
      </Box>

      <Frame>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1.1fr" }, gap: { xs: 5, md: 8 }, py: { xs: 6, md: 8 }, borderBottom: `1px solid ${brand.stone}` }}>
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, alignContent: "start" }}>
            {facts.map((fact) => (
              <Box key={fact.label}>
                <Eyebrow small tone="ink">
                  {fact.label}
                </Eyebrow>
                <Typography sx={{ mt: 1, fontFamily: "var(--font-cormorant), serif", fontSize: 22 }}>{fact.value}</Typography>
              </Box>
            ))}
          </Box>
          <Box>
            {(house.story.length ? house.story : [house.summary]).filter(Boolean).map((p) => (
              <Typography key={p.slice(0, 40)} sx={{ fontSize: 15, color: brand.muted, lineHeight: 1.85, mb: 2 }}>
                {p}
              </Typography>
            ))}
          </Box>
        </Box>

        <ShopClient
          basePath={`/houses/${house.slug}`}
          query={query}
          facets={facets}
          items={items}
          total={total}
          hide={["houses", "segments"]}
          heading={
            <Box>
              <Typography variant="h2" sx={{ fontSize: { xs: 26, md: 32 } }}>
                {house.name} at Exclusif
              </Typography>
              <Typography sx={{ mt: 0.5, fontSize: 13, color: brand.muted }}>
                {total} fragrance{total === 1 ? "" : "s"}
              </Typography>
            </Box>
          }
        />
        <Box sx={{ mt: -8, pb: 10 }}>
          <ActionLink href="/houses">Back to all houses</ActionLink>
        </Box>
      </Frame>
    </>
  );
}
