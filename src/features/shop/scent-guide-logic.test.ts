import { describe, expect, it } from "vitest";
import {
  buildCatalog,
  type RawProduct,
} from "@/features/catalog/build-catalog";
import { SCENT_FAMILIES } from "@/features/catalog/families";
import demo from "@/lib/server/demo/demo-data.json";
import {
  RELAXED_NOTE,
  budgetDistance,
  fitsBudget,
  guidePicks,
  guideResult,
  type Budget,
  type GuideAnswers,
  type GuidePick,
} from "./scent-guide-logic";

// The bands scent-guide.tsx offers (BUDGET_LOW 500,000, BUDGET_HIGH 1,000,000).
const UNDER: Budget = { min: null, max: 500_000, exclusive: true };
const MID: Budget = { min: 500_000, max: 1_000_000 };
const OVER: Budget = { min: 1_000_000, max: null, exclusive: true };

const HIM = { gender: "Masculine", genderParam: "men" };
const HER = { gender: "Feminine", genderParam: "women" };
const ANYONE = { gender: null, genderParam: null };

// Answers to the three scent questions that all point at one family.
const all = (family: string) => [[family], [family], [family]];

const pick = (
  slug: string,
  family: string,
  gender: string | null,
  priceFrom: number,
): GuidePick => ({
  slug,
  name: slug,
  houseName: "House",
  family,
  gender,
  image: null,
  priceFrom,
  multipleSizes: false,
});

const answers = (
  who: typeof HIM | typeof ANYONE,
  families: string[][],
  budget: Budget | null,
): GuideAnswers => ({
  ...who,
  families,
  budget,
});

const slugs = (picks: GuidePick[]) => picks.map((p) => p.slug);

describe("budget bands", () => {
  it("Under and Over leave the limit out; the middle band keeps both ends", () => {
    expect(fitsBudget(499_999, UNDER)).toBe(true);
    expect(fitsBudget(500_000, UNDER)).toBe(false);
    expect(fitsBudget(500_000, MID)).toBe(true);
    expect(fitsBudget(1_000_000, MID)).toBe(true);
    expect(fitsBudget(1_000_000, OVER)).toBe(false);
    expect(fitsBudget(1_000_001, OVER)).toBe(true);
    expect(fitsBudget(5, null)).toBe(true);
  });

  it("measures how far a price is from the band", () => {
    expect(budgetDistance(400_000, UNDER)).toBe(0);
    expect(budgetDistance(650_000, UNDER)).toBe(150_000);
    expect(budgetDistance(300_000, MID)).toBe(200_000);
    expect(budgetDistance(1_200_000, MID)).toBe(200_000);
  });
});

describe("who it is for", () => {
  const woody = [
    pick("w-feminine", "woody", "Feminine", 300_000),
    pick("w-masculine", "woody", "Masculine", 300_000),
    pick("w-unisex", "woody", "Unisex", 300_000),
    pick("w-feminine-2", "woody", "Feminine", 300_000),
  ];

  it("him + woody: never a Feminine-only fragrance", () => {
    const result = guideResult(woody, answers(HIM, all("woody"), null));
    expect(result.family).toBe("woody");
    expect(slugs(result.picks)).toEqual(["w-masculine", "w-unisex"]);
    expect(result.picks.every((p) => p.gender !== "Feminine")).toBe(true);
  });

  it("her: Unisex is welcome, Masculine-only is not", () => {
    const result = guideResult(woody, answers(HER, all("woody"), null));
    expect(slugs(result.picks)).toEqual([
      "w-feminine",
      "w-unisex",
      "w-feminine-2",
    ]);
  });

  it("never loosens who it is for, even to show something", () => {
    const onlyHers = [
      pick("f1", "floral", "Feminine", 300_000),
      pick("f2", "woody", "Feminine", 300_000),
    ];
    const result = guideResult(onlyHers, answers(HIM, all("woody"), UNDER));
    expect(result.picks).toEqual([]);
    expect(result.family).toBeNull();
    expect(result.note).toBeNull();
    expect(result.shopHref).toBe("/shop");
  });

  it("him + woody across the demo catalogue: no Feminine-only in any answer", () => {
    const picks = guidePicks(
      buildCatalog(demo.categories, demo.products as RawProduct[]).fragrances,
    );
    for (const family of SCENT_FAMILIES.map((f) => f.slug)) {
      for (const budget of [UNDER, MID, OVER, null]) {
        const result = guideResult(picks, answers(HIM, all(family), budget));
        expect(
          result.picks.every(
            (p) => p.gender === "Masculine" || p.gender === "Unisex",
          ),
        ).toBe(true);
      }
    }
  });
});

describe("budget", () => {
  const picks = [
    pick("amber-900", "amber", "Unisex", 900_000),
    pick("woody-1200", "woody", "Unisex", 1_200_000),
    pick("woody-700", "woody", "Unisex", 700_000),
    pick("woody-2000", "woody", "Unisex", 2_000_000),
    pick("woody-950", "woody", "Unisex", 950_000),
  ];

  it("keeps to the budget and carries it to /shop", () => {
    const result = guideResult(picks, answers(HIM, all("woody"), MID));
    expect(result.family).toBe("woody");
    expect(slugs(result.picks)).toEqual(["woody-700", "woody-950"]);
    expect(result.note).toBeNull();
    expect(result.shopHref).toBe(
      "/shop?family=woody&gender=men&min=500000&max=1000000",
    );
  });

  it("when the first family has nothing in the budget, the next by points takes over", () => {
    const cheapAmber = [
      ...picks,
      pick("amber-400", "amber", "Unisex", 400_000),
    ];
    const result = guideResult(
      cheapAmber,
      answers(HIM, [["woody"], ["woody"], ["amber"]], UNDER),
    );
    expect(result.family).toBe("amber");
    expect(slugs(result.picks)).toEqual(["amber-400"]);
    expect(result.note).toBeNull();
    expect(result.shopHref).toBe("/shop?family=amber&gender=men&max=500000");
  });

  it("a budget nothing in stock fits: loosened, closest first, with the line", () => {
    const result = guideResult(picks, answers(HIM, all("woody"), UNDER));
    expect(result.family).toBe("woody");
    expect(slugs(result.picks)).toEqual([
      "woody-700",
      "woody-950",
      "woody-1200",
    ]);
    expect(result.note).toBe(RELAXED_NOTE);
    expect(RELAXED_NOTE).toBe(
      "Nothing in your budget yet — here are the closest.",
    );
    // /shop would show nothing under the budget, so the link leaves it out.
    expect(result.shopHref).toBe("/shop?family=woody&gender=men");
  });

  it("Over a million, loosened, shows the dearest first", () => {
    const cheap = picks.filter((p) => p.priceFrom < 1_000_000);
    const result = guideResult(cheap, answers(ANYONE, all("woody"), OVER));
    expect(slugs(result.picks)).toEqual(["woody-950", "woody-700"]);
    expect(result.note).toBe(RELAXED_NOTE);
  });
});

describe("anyone + any budget is the guide as it was", () => {
  const { fragrances } = buildCatalog(
    demo.categories,
    demo.products as RawProduct[],
  );
  const picks = guidePicks(fragrances);

  // The guide before 2026-12-12: score the families the shop stocks, take the
  // first three of the winner.
  const before = (familyAnswers: string[][]) => {
    const stocked = new Set(
      picks.map((p) => p.family).filter((f): f is string => Boolean(f)),
    );
    const score = new Map<string, number>();
    familyAnswers.flat().forEach((f) => score.set(f, (score.get(f) ?? 0) + 1));
    const order = SCENT_FAMILIES.map((f) => f.slug).filter((s) =>
      stocked.has(s),
    );
    const family =
      [...order].sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0))[0] ??
      null;
    return {
      family,
      slugs: picks
        .filter((p) => p.family === family)
        .slice(0, 3)
        .map((p) => p.slug),
    };
  };

  const QUESTION_FAMILIES = [
    [
      ["woody", "amber"],
      ["floral", "musky"],
      ["citrus", "aromatic"],
      ["gourmand", "leather"],
    ],
    [
      ["woody", "leather"],
      ["floral", "musky"],
      ["citrus", "aromatic"],
      ["gourmand", "amber"],
    ],
    [
      ["citrus", "aromatic", "musky"],
      ["amber", "leather", "woody"],
      ["woody", "amber", "leather"],
      ["citrus", "floral", "aromatic"],
    ],
  ];

  it("gives the same family and the same three picks for all 64 answers", () => {
    expect(picks.length).toBeGreaterThan(0);
    let checked = 0;
    for (const a of QUESTION_FAMILIES[0])
      for (const b of QUESTION_FAMILIES[1])
        for (const c of QUESTION_FAMILIES[2]) {
          const familyAnswers = [a, b, c];
          const now = guideResult(picks, answers(ANYONE, familyAnswers, null));
          const then = before(familyAnswers);
          expect({ family: now.family, slugs: slugs(now.picks) }).toEqual(then);
          expect(now.note).toBeNull();
          expect(now.shopHref).toBe(`/shop?family=${then.family}`);
          checked += 1;
        }
    expect(checked).toBe(64);
  });
});
