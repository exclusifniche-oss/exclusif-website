import type { Metadata } from "next";
import NextLink from "next/link";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { ChevronDownIcon } from "@/components/ui/icons";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { buildMetadata } from "@/lib/metadata";
import { getFaq } from "@/services/catalog/catalog.service";
import { brand } from "@/theme/tokens";

export const dynamic = "force-dynamic";

export const generateMetadata = (): Promise<Metadata> =>
  buildMetadata({ title: "FAQ", description: "Delivery, payment, authenticity and returns — answered.", path: "/faq" });

/** Questions and answers come from HawiliERP → Online store → FAQ. */
export default async function FaqPage() {
  const faq = await getFaq();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })),
  };

  return (
    <Frame sx={{ pt: { xs: 7, md: 11 }, pb: { xs: 10, md: 14 } }}>
      {faq.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} /> : null}
      <Box sx={{ maxWidth: 900, mx: "auto" }}>
        <Eyebrow>Help</Eyebrow>
        <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 42, md: 60 } }}>
          Questions, answered
        </Typography>
        <Typography sx={{ mt: 2.5, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>
          Delivery, payment, authenticity and returns. Anything else, just ask us on WhatsApp.
        </Typography>

        <Box sx={{ mt: 6, borderTop: `1px solid ${brand.stone}` }}>
          {faq.map((item) => (
            <Accordion key={item.id}>
              <AccordionSummary expandIcon={<ChevronDownIcon size={16} strokeWidth={1.5} />}>
                <Typography component="h2" sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: { xs: 19, md: 22 } }}>
                  {item.question}
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Typography sx={{ fontSize: 15, color: brand.muted, lineHeight: 1.8, maxWidth: 720, whiteSpace: "pre-line" }}>{item.answer}</Typography>
              </AccordionDetails>
            </Accordion>
          ))}
          {!faq.length ? (
            <Typography sx={{ py: 4, color: brand.muted }}>Our answers are being written. In the meantime, ask us directly.</Typography>
          ) : null}
        </Box>

        <Box sx={{ mt: 6, display: "flex", gap: 1.5, flexWrap: "wrap" }}>
          <Button variant="contained" component={NextLink} href="/contact">
            Ask us a question
          </Button>
          <Button variant="outlined" component={NextLink} href="/policies">
            Delivery & returns
          </Button>
        </Box>
      </Box>
    </Frame>
  );
}
