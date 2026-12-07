import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { buildMetadata } from "@/lib/metadata";
import { getCatalog } from "@/services/catalog/catalog.service";
import { contentService } from "@/services/content/content.service";
import { brand } from "@/theme/tokens";

export const dynamic = "force-dynamic";

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({ title: "Our story", description: "Who we are and why we carry so few houses.", path: "/about" });

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const words = (n: number) => NUMBER_WORDS[n] ?? String(n);

export default async function AboutPage() {
  const [settings, { houses, fragrances }] = await Promise.all([contentService.getSettingsBundle(), getCatalog()]);
  // The story is the business's own words: HawiliERP → Settings → Brand → About us.
  const story = settings.brand.aboutText
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean);
  const stocked = houses.filter((h) => h.fragranceCount > 0).length;

  const values = [
    {
      title: "Small, deliberately",
      copy: `${words(stocked)} house${stocked === 1 ? "" : "s"}. ${words(fragrances.length)} fragrance${fragrances.length === 1 ? "" : "s"}. We would rather know every bottle than fill a warehouse.`,
    },
    { title: "Chosen on skin", copy: "Nothing is bought from a catalogue. Every fragrance here has been worn for weeks before we order it." },
    { title: "Advice, not pressure", copy: "If a fragrance is wrong for you, we will say so — and suggest something better." },
  ];

  return (
    <Frame>
      <Box sx={{ pt: { xs: 7, md: 11 }, pb: { xs: 6, md: 8 }, maxWidth: 820 }}>
        <Eyebrow>Our story</Eyebrow>
        <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 40, md: 60 } }}>
          A quiet counter for people who wear fragrance for themselves.
        </Typography>
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.1fr 1fr" }, gap: { xs: 5, md: 8 }, pb: { xs: 7, md: 10 } }}>
        <Box sx={{ position: "relative", aspectRatio: "4 / 5", bgcolor: brand.stone, overflow: "hidden" }}>
          <Image
            src="/images/editorial/store.webp"
            alt="The Exclusif counter: a pale stone surface with bottles on a linen runner"
            fill
            priority
            sizes="(min-width: 900px) 55vw, 100vw"
            style={{ objectFit: "cover" }}
          />
        </Box>
        <Box sx={{ alignSelf: "center" }}>
          {(story.length ? story : [settings.brand.tagline].filter(Boolean)).map((p) => (
            <Typography key={p.slice(0, 40)} sx={{ fontSize: 16, color: brand.muted, lineHeight: 1.85, mb: 2.5 }}>
              {p}
            </Typography>
          ))}
          <Box sx={{ mt: 3, display: "flex", gap: 1.5, flexWrap: "wrap" }}>
            <Button variant="contained" component={NextLink} href="/shop">
              Explore the collection
            </Button>
            <Button variant="outlined" component={NextLink} href="/contact">
              Visit or write to us
            </Button>
          </Box>
        </Box>
      </Box>

      <Box sx={{ borderTop: `1px solid ${brand.stone}`, py: { xs: 6, md: 9 }, display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" }, gap: { xs: 4, md: 5 } }}>
        {values.map((value) => (
          <Box key={value.title}>
            <Typography sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 26 }}>{value.title}</Typography>
            <Typography sx={{ mt: 1.5, fontSize: 14, color: brand.muted, lineHeight: 1.8 }}>{value.copy}</Typography>
          </Box>
        ))}
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 3, pb: { xs: 8, md: 12 } }}>
        {[
          { src: "/images/editorial/hands.webp", alt: "A perfumer pouring concentrate through a funnel" },
          { src: "/images/editorial/atelier.webp", alt: "Morning light in a perfumer's atelier" },
        ].map((img) => (
          <Box key={img.src} sx={{ position: "relative", aspectRatio: "4 / 3", bgcolor: brand.stone, overflow: "hidden" }}>
            <Image src={img.src} alt={img.alt} fill sizes="(min-width: 600px) 50vw, 100vw" style={{ objectFit: "cover" }} />
          </Box>
        ))}
      </Box>
    </Frame>
  );
}
