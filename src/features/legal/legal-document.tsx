import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import { brand } from "@/theme/tokens";

export type LegalSection = {
  id: string;
  title: string;
  body: ReactNode;
};

type LegalDocumentProps = {
  overline: string;
  title: string;
  intro: string;
  lastUpdated?: string;
  sections: LegalSection[];
  closing?: ReactNode;
};

/** The shell shared by Terms, Privacy and Policies: one narrow, readable measure. */
export const LegalDocument = ({ overline, title, intro, lastUpdated, sections, closing }: LegalDocumentProps) => (
  <Frame sx={{ py: { xs: 7, md: 11 } }}>
    <Box sx={{ maxWidth: 760, mx: "auto" }}>
      <Eyebrow>{overline}</Eyebrow>
      <Typography variant="h1" sx={{ mt: 2, fontSize: { xs: 40, md: 56 } }}>
        {title}
      </Typography>
      <Typography sx={{ mt: 2.5, fontSize: 15, color: brand.muted, lineHeight: 1.7 }}>{intro}</Typography>
      {lastUpdated ? (
        <Typography variant="eyebrowSm" component="p" sx={{ mt: 2, color: brand.muted }}>
          Last updated {lastUpdated}
        </Typography>
      ) : null}

      <Box sx={{ mt: 6, borderTop: `1px solid ${brand.stone}` }}>
        {sections.map((section) => (
          <Box
            key={section.id}
            component="section"
            id={section.id}
            sx={{ scrollMarginTop: 112, py: { xs: 4, md: 5 }, borderBottom: `1px solid ${brand.stone}` }}
          >
            <Typography variant="h2" sx={{ fontSize: { xs: 24, md: 28 }, mb: 2 }}>
              {section.title}
            </Typography>
            <Box
              sx={{
                display: "grid",
                gap: 1.5,
                color: brand.muted,
                fontSize: 15,
                lineHeight: 1.8,
                "& a": { color: brand.ink, textDecoration: "underline", textUnderlineOffset: 3 },
                "& strong": { color: brand.ink, fontWeight: 500 },
              }}
            >
              {section.body}
            </Box>
          </Box>
        ))}
      </Box>
      {closing ? <Box sx={{ mt: 4, color: brand.muted, fontSize: 14, "& a": { color: brand.ink, textDecoration: "underline" } }}>{closing}</Box> : null}
    </Box>
  </Frame>
);

export const LegalParagraph = ({ children }: { children: ReactNode }) => (
  <Typography component="p" sx={{ fontSize: "inherit", lineHeight: "inherit", color: "inherit", m: 0 }}>
    {children}
  </Typography>
);

export const LegalList = ({ items }: { items: ReactNode[] }) => (
  <Box component="ul" sx={{ pl: 3, m: 0 }}>
    {items.map((item, index) => (
      <Box component="li" key={index} sx={{ mb: 0.75 }}>
        {item}
      </Box>
    ))}
  </Box>
);
