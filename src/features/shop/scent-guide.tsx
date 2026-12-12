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
import { familyBySlug } from "@/features/catalog/families";
import { guideResult, type Budget, type GuideAnswers, type GuidePick } from "@/features/shop/scent-guide-logic";
import { useMoney } from "@/hooks/use-currency-store";
import { brand } from "@/theme/tokens";

/**
 * Budget limits in TZS, compared with each fragrance's cheapest size.
 * Change them here; the answers' wording follows.
 */
const BUDGET_LOW = 500_000;
const BUDGET_HIGH = 1_000_000;

const tzs = (amount: number) => `TZS ${amount.toLocaleString("en-US")}`;

/** Question 1: who it is for. Unisex suits both, as on /shop (matchesGender). */
const GENDER_OPTIONS: { label: string; gender: string | null; param: string | null }[] = [
  { label: "For him", gender: "Masculine", param: "men" },
  { label: "For her", gender: "Feminine", param: "women" },
  { label: "For anyone", gender: null, param: null },
];

/** Questions 2–4: the notes. Each answer scores the families it lists. */
const SCENT_QUESTIONS = [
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

/** Question 5: the budget. */
const BUDGET_OPTIONS: { label: string; budget: Budget | null }[] = [
  { label: `Under ${tzs(BUDGET_LOW)}`, budget: { min: null, max: BUDGET_LOW, exclusive: true } },
  { label: `${tzs(BUDGET_LOW)} – ${BUDGET_HIGH.toLocaleString("en-US")}`, budget: { min: BUDGET_LOW, max: BUDGET_HIGH } },
  { label: `Over ${tzs(BUDGET_HIGH)}`, budget: { min: BUDGET_HIGH, max: null, exclusive: true } },
  { label: "Any budget", budget: null },
];

/** Every step in order: who, the three scent questions, the budget. */
const STEPS: { prompt: string; options: { label: string }[] }[] = [
  { prompt: "Who is it for?", options: GENDER_OPTIONS },
  ...SCENT_QUESTIONS,
  { prompt: "What would you like to spend?", options: BUDGET_OPTIONS },
];

/** The answers (one option index per step) as the guide's rules read them. */
const readAnswers = (answers: number[]): GuideAnswers => {
  const who = GENDER_OPTIONS[answers[0]] ?? GENDER_OPTIONS[2];
  return {
    gender: who.gender,
    genderParam: who.param,
    families: SCENT_QUESTIONS.map((q, i) => q.options[answers[i + 1]]?.families ?? []),
    budget: BUDGET_OPTIONS[answers[SCENT_QUESTIONS.length + 1]]?.budget ?? null,
  };
};

const COUNT_WORDS = ["None", "One", "Two", "Three"];

export type { GuidePick };

export const ScentGuide = ({ picks }: { picks: GuidePick[] }) => {
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const { format } = useMoney();
  const stocked = new Set(picks.map((p) => p.family).filter((f): f is string => Boolean(f)));
  if (stocked.size === 0) return null;

  const step = answers.length;
  const done = step >= STEPS.length;
  const result = done ? guideResult(picks, readAnswers(answers)) : null;
  const family = result?.family ?? null;
  const familyInfo = familyBySlug(family);
  const results = result?.picks ?? [];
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
            Answer 5 short questions about the notes you love and we will point you to three fragrances worth trying first.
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
            About 45 seconds
          </Typography>
        </Box>
      </Box>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md" aria-labelledby="scent-guide-title">
        <Box sx={{ px: { xs: 3, md: 5 }, py: { xs: 3, md: 5 } }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", pb: 2.5, borderBottom: `1px solid ${brand.stone}` }}>
            <Box>
              <Eyebrow small>The scent guide</Eyebrow>
              <Eyebrow small sx={{ mt: 0.5 }}>
                {done ? "Your direction" : `Question ${step + 1} of ${STEPS.length}`}
              </Eyebrow>
            </Box>
            <IconButton aria-label="Close the scent guide" onClick={() => setOpen(false)} sx={{ mr: -1.25, mt: -1 }}>
              <CloseIcon {...ICON} />
            </IconButton>
          </Box>

          {!done ? (
            <>
              <Typography id="scent-guide-title" variant="h2" sx={{ mt: 4, mb: 3, fontSize: { xs: 28, md: 36 } }}>
                {STEPS[step].prompt}
              </Typography>
              <Box sx={{ display: "grid", gap: 1 }}>
                {STEPS[step].options.map((option, index) => (
                  <ButtonBase
                    key={option.label}
                    onClick={() => setAnswers([...answers, index])}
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
              {familyInfo && results.length ? (
                <Typography sx={{ mt: 1, color: brand.muted, fontSize: 15 }}>
                  {familyInfo.blurb} {COUNT_WORDS[results.length]} to try first:
                </Typography>
              ) : null}
              {!results.length ? (
                <Typography sx={{ mt: 1, color: brand.muted, fontSize: 15 }}>
                  Nothing in the shop suits that just yet.
                </Typography>
              ) : null}
              {result?.note ? (
                <Typography role="status" sx={{ mt: 1, color: brand.cognac, fontSize: 13 }}>
                  {result.note}
                </Typography>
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
                <Button variant="contained" component={NextLink} href={result?.shopHref ?? "/shop"} onClick={() => setOpen(false)}>
                  {familyInfo ? `See all ${familyInfo.name}` : "See the shop"}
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
