import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { buildMetadata } from "@/lib/metadata";
import { brand } from "@/theme/tokens";

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({
    title: "Authenticity",
    description: "How Exclusif buys, stores and hands over every bottle — sealed, genuine and documented.",
    path: "/authenticity",
  });

/*
 * CONTENT TO CONFIRM BEFORE LAUNCH: this page states how the business sources
 * and stores its stock (copy from the approved prototype). The owner must
 * confirm every claim is true — especially the paperwork and refund promises.
 */
const PILLARS = [
  {
    title: "Direct from the house",
    copy: "We buy from each perfumer or their appointed distributor for our region. No grey market, no resellers.",
  },
  {
    title: "Checked on arrival",
    copy: "Every bottle is inspected against the house batch code, cellophane seal and box printing before it reaches the shelf.",
  },
  {
    title: "Documented",
    copy: "Invoices and import paperwork are kept for every shipment and available for you to see on request.",
  },
];

const FAQ = [
  {
    q: "How do I know a bottle is authentic?",
    a: "Every bottle comes in the house’s original sealed box with an intact batch code printed by the manufacturer. If you would like, we will send a photograph of the batch code before dispatch.",
  },
  {
    q: "Do you sell decants or testers?",
    a: "No. We only sell full, sealed retail bottles. Travel sprays, when listed, are the house’s own sealed travel format.",
  },
  {
    q: "What if something is wrong?",
    a: "Message us within 7 days of delivery. If a bottle is damaged, not what you ordered, or you believe it is not genuine, we refund or replace it in full.",
  },
];

const Split = ({
  eyebrow,
  title,
  body,
  image,
  alt,
  flip,
}: {
  eyebrow: string;
  title: string;
  body: string;
  image: string;
  alt: string;
  flip?: boolean;
}) => (
  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: { xs: 4, md: 8 }, alignItems: "center", py: { xs: 6, md: 9 }, borderTop: `1px solid ${brand.stone}` }}>
    <Box sx={{ order: { md: flip ? 2 : 1 }, position: "relative", aspectRatio: "4 / 5", bgcolor: brand.stone, overflow: "hidden" }}>
      <Image src={image} alt={alt} fill sizes="(min-width: 900px) 50vw, 100vw" style={{ objectFit: "cover" }} />
    </Box>
    <Box sx={{ order: { md: flip ? 1 : 2 }, maxWidth: 480 }}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <Typography variant="h2" sx={{ mt: 2, fontSize: { xs: 32, md: 42 } }}>
        {title}
      </Typography>
      <Typography sx={{ mt: 2.5, fontSize: 15, color: brand.muted, lineHeight: 1.8 }}>{body}</Typography>
    </Box>
  </Box>
);

export default function AuthenticityPage() {
  return (
    <Frame>
      <Box sx={{ pt: { xs: 7, md: 11 }, pb: { xs: 6, md: 8 }, maxWidth: 760 }}>
        <Eyebrow>Authenticity</Eyebrow>
        <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 42, md: 64 } }}>
          100% authentic. Sourced with care.
        </Typography>
        <Typography sx={{ mt: 3, fontSize: 16, color: brand.muted, lineHeight: 1.8 }}>
          Niche fragrance is expensive, and the market is full of bottles that are not what they claim to be. Here is
          exactly how Exclusif buys, stores and hands over every bottle.
        </Typography>
      </Box>

      <Box sx={{ position: "relative", height: { xs: 260, md: 480 }, bgcolor: brand.stone, overflow: "hidden" }}>
        <Image src="/images/editorial/organ.webp" alt="Rows of glass essence vials in a perfumer's organ" fill priority sizes="100vw" style={{ objectFit: "cover" }} />
      </Box>

      <Box sx={{ py: { xs: 6, md: 9 } }}>
        <Eyebrow>How we source</Eyebrow>
        <Box sx={{ mt: 4, display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" }, gap: { xs: 4, md: 5 } }}>
          {PILLARS.map((pillar, i) => (
            <Box key={pillar.title} sx={{ borderTop: `1px solid ${brand.ink}`, pt: 3 }}>
              <Typography sx={{ fontSize: 11, letterSpacing: "0.18em", color: brand.muted }}>0{i + 1}</Typography>
              <Typography sx={{ mt: 1, fontFamily: "var(--font-cormorant), serif", fontSize: 26 }}>{pillar.title}</Typography>
              <Typography sx={{ mt: 1.5, fontSize: 14, color: brand.muted, lineHeight: 1.8 }}>{pillar.copy}</Typography>
            </Box>
          ))}
        </Box>
      </Box>

      <Split
        eyebrow="Storage"
        title="Kept the way the house intended"
        body="Heat and light are what damage fragrance. In Dar es Salaam that means deliberate care: a dark, air-conditioned stockroom, and no bottles sitting in a shop window."
        image="/images/editorial/plaster.webp"
        alt="Bottles stored on a cool travertine shelf"
      />
      <Split
        eyebrow="What you receive"
        title="The original box, sealed."
        body="Your fragrance arrives in the house’s own sealed packaging, inside an Exclusif parcel with a handwritten card and an authenticity slip. If gift wrap is chosen, we wrap the sealed box — never open it."
        image="/images/editorial/parcel.webp"
        alt="A sealed perfume parcel wrapped in ivory paper"
        flip
      />

      <Box sx={{ py: { xs: 6, md: 9 }, borderTop: `1px solid ${brand.stone}`, display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 2fr" }, gap: { xs: 3, md: 8 } }}>
        <Typography variant="h2" sx={{ fontSize: { xs: 30, md: 38 } }}>
          A short FAQ
        </Typography>
        <Box>
          {FAQ.map((item) => (
            <Box key={item.q} sx={{ py: 3, borderTop: `1px solid ${brand.stone}`, "&:first-of-type": { borderTop: 0, pt: 0 } }}>
              <Typography sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 22 }}>{item.q}</Typography>
              <Typography sx={{ mt: 1, fontSize: 14, color: brand.muted, lineHeight: 1.8 }}>{item.a}</Typography>
            </Box>
          ))}
          <Box sx={{ mt: 4, display: "flex", gap: 1.5, flexWrap: "wrap" }}>
            <Button variant="contained" component={NextLink} href="/shop">
              Explore the collection
            </Button>
            <Button variant="outlined" component={NextLink} href="/contact">
              Ask us anything
            </Button>
          </Box>
        </Box>
      </Box>
    </Frame>
  );
}
