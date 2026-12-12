"use client";

import Image from "next/image";
import NextLink from "next/link";
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { ArrowLeftIcon, CloseIcon, ICON, SparklesIcon } from "@/components/ui/icons";
import { Eyebrow } from "@/components/ui/primitives";
import { SCENT_FAMILIES, familyBySlug } from "@/features/catalog/families";
import { useMoney } from "@/hooks/use-currency-store";
import { brand } from "@/theme/tokens";

const QUESTIONS = [
  {
    prompt: "Which direction pulls you in first?",
    options: [
      { label: "Dry woods and resins", families: ["woody", "amber"] },
      { label: "Petals and soft powder", families: ["floral", "musky"] },
      { label: "Bright citrus and herbs", families: ["citrus", "aromatic"] },
      { label: "Cacao, suede and smoke", families: ["gourmand", "leather"] },
    ],
  },
  {
    prompt: "Which note would you wear on its own?",
    options: [
      { label: "Cedar and vetiver", families: ["woody", "leather"] },
      { label: "Rose and iris", families: ["floral", "musky"] },
      { label: "Bergamot and black tea", families: ["citrus", "aromatic"] },
      { label: "Vanilla and cacao", families: ["gourmand", "amber"] },
    ],
  },
  {
    prompt: "When will you wear it most?",
    options: [
      { label: "Daylight, at work", families: ["citrus", "aromatic", "musky"] },
      { label: "Evening, out", families: ["amber", "leather", "woody"] },
      { label: "Cool, grey weather", families: ["woody", "amber", "leather"] },
      { label: "Heat and open air", families: ["citrus", "floral", "aromatic"] },
    ],
  },
];

export type GuidePick = {
  slug: string;
  name: string;
  houseName: string | null;
  family: string | null;
  image: string | null;
  priceFrom: number;
  multipleSizes: boolean;
};

/** Scores the answers; ties go to the family listed first. Only families the shop stocks count. */
const winningFamily = (answers: string[][], stocked: Set<string>) => {
  const score = new Map<string, number>();
  answers.flat().forEach((f) => score.set(f, (score.get(f) ?? 0) + 1));
  const order = SCENT_FAMILIES.map((f) => f.slug).filter((s) => stocked.has(s));
  return [...order].sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0))[0] ?? null;
};

export const ScentGuide = ({ picks }: { picks: GuidePick[] }) => {
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<string[][]>([]);
  const { format } = useMoney();
  const stocked = new Set(picks.map((p) => p.family).filter((f): f is string => Boolean(f)));
  if (stocked.size === 0) return null;

  const step = answers.length;
  const done = step >= QUESTIONS.length;
  const family = done ? winningFamily(answers, stocked) : null;
  const familyInfo = familyBySlug(family);
  const results = picks.filter((p) => p.family === family).slice(0, 3);
  const reset = () => setAnswers([]);

  return (
    <>
      <Box
        sx={{
          mt: { xs: 4, md: 4 },
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          alignItems: { xs: "flex-start", md: "center" },
          justifyContent: "space-between",
          gap: 3,
          border: `1px solid ${brand.stone}`,
          bgcolor: brand.paper,
          px: { xs: 3, md: 4 },
          py: { xs: 3.5, md: 4 },
        }}
      >
        <Box sx={{ maxWidth: 560 }}>
          <Eyebrow small>The scent guide</Eyebrow>
          <Typography sx={{ mt: 1, fontFamily: "var(--font-cormorant), serif", fontSize: { xs: 26, md: 30 }, lineHeight: 1.2 }}>
            Not sure where to begin?
          </Typography>
          <Typography sx={{ mt: 1, fontSize: 14, color: brand.muted, lineHeight: 1.7 }}>
            Answer 3 short questions about the notes you love and we will point you to three fragrances worth trying first.
          </Typography>
        </Box>
        <Box sx={{ textAlign: { md: "right" }, width: { xs: "100%", md: "auto" } }}>
          <Button
            variant="contained"
            onClick={() => {
              reset();
              setOpen(true);
            }}
            startIcon={<SparklesIcon size={14} strokeWidth={1.5} />}
            sx={{ width: { xs: "100%", md: "auto" } }}
          >
            Find your fragrance
          </Button>
          <Typography variant="eyebrowSm" component="p" sx={{ mt: 1.5, color: brand.muted }}>
            About 30 seconds
          </Typography>
        </Box>
      </Box>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md" aria-labelledby="scent-guide-title">
        <Box sx={{ px: { xs: 3, md: 5 }, py: { xs: 3, md: 5 } }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", pb: 2.5, borderBottom: `1px solid ${brand.stone}` }}>
            <Box>
              <Eyebrow small>The scent guide</Eyebrow>
              <Eyebrow small sx={{ mt: 0.5 }}>
                {done ? "Your direction" : `Question ${step + 1} of ${QUESTIONS.length}`}
              </Eyebrow>
            </Box>
            <IconButton aria-label="Close the scent guide" onClick={() => setOpen(false)} sx={{ mr: -1.25, mt: -1 }}>
              <CloseIcon {...ICON} />
            </IconButton>
          </Box>

          {!done ? (
            <>
              <Typography id="scent-guide-title" variant="h2" sx={{ mt: 4, mb: 3, fontSize: { xs: 28, md: 36 } }}>
                {QUESTIONS[step].prompt}
              </Typography>
              <Box sx={{ display: "grid", gap: 1 }}>
                {QUESTIONS[step].options.map((option) => (
                  <ButtonBase
                    key={option.label}
                    onClick={() => setAnswers([...answers, option.families])}
                    sx={{
                      justifyContent: "flex-start",
                      textAlign: "left",
                      border: `1px solid ${brand.stone}`,
                      bgcolor: brand.paper,
                      px: 2,
                      py: 2,
                      fontSize: 15,
                      "&:hover": { borderColor: brand.ink },
                    }}
                  >
                    {option.label}
                  </ButtonBase>
                ))}
              </Box>
              {step > 0 ? (
                <Button variant="text" startIcon={<ArrowLeftIcon size={14} />} onClick={() => setAnswers(answers.slice(0, -1))} sx={{ mt: 3, fontSize: 10 }}>
                  Back
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <Typography id="scent-guide-title" variant="h2" sx={{ mt: 4, fontSize: { xs: 30, md: 40 } }}>
                {familyInfo?.name ?? "Your picks"}
              </Typography>
              {familyInfo ? (
                <Typography sx={{ mt: 1, color: brand.muted, fontSize: 15 }}>{familyInfo.blurb} Three to try first:</Typography>
              ) : null}
              <Box sx={{ mt: 3, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" }, gap: 2 }}>
                {results.map((pick) => (
                  <Box
                    key={pick.slug}
                    component={NextLink}
                    href={`/fragrance/${pick.slug}`}
                    onClick={() => setOpen(false)}
                    sx={{ display: { xs: "flex", sm: "block" }, gap: 2, "&:hover .pick-name": { color: brand.cognac } }}
                  >
                    <Box sx={{ position: "relative", width: { xs: 88, sm: "100%" }, aspectRatio: "4 / 5", flexShrink: 0, bgcolor: brand.stone }}>
                      {pick.image ? <Image src={pick.image} alt={`${pick.name}${pick.houseName ? ` by ${pick.houseName}` : ""}`} fill sizes="(min-width: 600px) 240px, 88px" style={{ objectFit: "cover" }} /> : null}
                    </Box>
                    <Box sx={{ pt: { sm: 1.5 } }}>
                      {pick.houseName ? (
                        <Eyebrow small tone="muted">
                          {pick.houseName}
                        </Eyebrow>
                      ) : null}
                      <Typography className="pick-name" sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 20, lineHeight: 1.2 }}>
                        {pick.name}
                      </Typography>
                      <Typography sx={{ mt: 0.5, fontSize: 13 }}>
                        {pick.multipleSizes ? "From " : ""}
                        {format(pick.priceFrom)}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
              <Box sx={{ mt: 4, display: "flex", flexWrap: "wrap", gap: 1.5 }}>
                <Button variant="contained" component={NextLink} href={`/shop?family=${family}`} onClick={() => setOpen(false)}>
                  See all {familyInfo?.name ?? ""}
                </Button>
                <Button variant="outlined" onClick={reset}>
                  Start again
                </Button>
              </Box>
            </>
          )}
        </Box>
      </Dialog>
    </>
  );
};
