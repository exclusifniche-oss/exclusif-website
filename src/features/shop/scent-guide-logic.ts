/**
 * The scent guide's choice, kept apart from its screen so it can be tested.
 * scent-guide.tsx holds the questions and the budget limits; this decides,
 * from the answers, which family to suggest and which fragrances in it.
 *
 * Rules (the owner's, 2026-12-12):
 *  - The three scent questions score families exactly as before.
 *  - Only families with a fragrance that suits the person and the budget can
 *    win, so the next family by points takes over when the first has none.
 *  - When nothing anywhere fits the budget, the budget alone is loosened and
 *    the closest prices are shown with RELAXED_NOTE. Who it is for is never
 *    loosened: a Feminine-only fragrance is never suggested "for him".
 *  - At most three results, those in the budget first (then the closest).
 *    The guide is handed only fragrances in stock, so every result is in stock.
 */
import { SCENT_FAMILIES } from "@/features/catalog/families";
import type { Fragrance } from "@/features/catalog/types";
import { matchesGender, shopQueryString } from "@/features/catalog/query";

export type GuidePick = {
  slug: string;
  name: string;
  houseName: string | null;
  family: string | null;
  gender: string | null;
  image: string | null;
  /** The cheapest size's price, in TZS — what the budget is compared with. */
  priceFrom: number;
  multipleSizes: boolean;
};

/** What the guide may suggest: the fragrances in stock, as the shop page hands them over. */
export const guidePicks = (fragrances: Fragrance[]): GuidePick[] =>
  fragrances
    .filter((f) => f.inStock)
    .map((f) => ({
      slug: f.slug,
      name: f.name,
      houseName: f.house?.name ?? null,
      family: f.family,
      gender: f.gender,
      image: f.images[0] ?? null,
      priceFrom: f.priceFrom,
      multipleSizes: f.sizes.length > 1,
    }));

/** A price band in TZS; null leaves that side open. */
export type Budget = {
  min: number | null;
  max: number | null;
  /** "Under" and "Over" leave the limit itself out; a range keeps both ends. */
  exclusive?: boolean;
};

export type GuideAnswers = {
  /** The gender the fragrance must suit ("Masculine", "Feminine"); null for anyone. */
  gender: string | null;
  /** How /shop's URL says it ("men", "women"); null for anyone. */
  genderParam: string | null;
  /** The families each scent answer points to. */
  families: string[][];
  /** null for any budget. */
  budget: Budget | null;
};

export type GuideResult = {
  family: string | null;
  picks: GuidePick[];
  /** Shown under the results when the budget had to be loosened. */
  note: string | null;
  /** "See all": the family on /shop with the same filters. */
  shopHref: string;
};

export const RELAXED_NOTE =
  "Nothing in your budget yet — here are the closest.";
export const MAX_RESULTS = 3;

export const fitsBudget = (price: number, budget: Budget | null): boolean => {
  if (!budget) return true;
  const { min, max, exclusive } = budget;
  if (min !== null && (exclusive ? price <= min : price < min)) return false;
  if (max !== null && (exclusive ? price >= max : price > max)) return false;
  return true;
};

/** How far a price sits outside the band (0 inside it): the closest show first. */
export const budgetDistance = (
  price: number,
  budget: Budget | null,
): number => {
  if (!budget || fitsBudget(price, budget)) return 0;
  if (budget.min !== null && price <= budget.min) return budget.min - price;
  if (budget.max !== null && price >= budget.max) return price - budget.max;
  return 0;
};

/** Scores the answers; ties go to the family listed first. Only `eligible` families count. */
export const winningFamily = (
  answers: string[][],
  eligible: Set<string>,
): string | null => {
  const score = new Map<string, number>();
  answers.flat().forEach((f) => score.set(f, (score.get(f) ?? 0) + 1));
  const order = SCENT_FAMILIES.map((f) => f.slug).filter((s) =>
    eligible.has(s),
  );
  return (
    [...order].sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0))[0] ??
    null
  );
};

const familiesOf = (picks: GuidePick[]) =>
  new Set(picks.map((p) => p.family).filter((f): f is string => Boolean(f)));

export const guideResult = (
  picks: GuidePick[],
  answers: GuideAnswers,
): GuideResult => {
  const forWhom = answers.gender
    ? picks.filter((p) => matchesGender(p, [answers.gender as string]))
    : picks;
  const inBudget = forWhom.filter((p) =>
    fitsBudget(p.priceFrom, answers.budget),
  );
  const relaxed = inBudget.length === 0 && forWhom.length > 0;
  const pool = relaxed ? forWhom : inBudget;
  const family = winningFamily(answers.families, familiesOf(pool));

  const results = pool
    .map((pick, index) => ({
      pick,
      index,
      distance: budgetDistance(pick.priceFrom, answers.budget),
    }))
    .filter(({ pick }) => family !== null && pick.family === family)
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
    .slice(0, MAX_RESULTS)
    .map(({ pick }) => pick);

  // With nothing to suggest at all, "See the shop" opens the whole shop.
  const shopHref = !family
    ? "/shop"
    : `/shop${shopQueryString({
        families: family ? [family] : [],
        genders: answers.genderParam ? [answers.genderParam] : [],
        // A loosened budget is not carried: /shop would show nothing in it.
        min: relaxed ? null : (answers.budget?.min ?? null),
        max: relaxed ? null : (answers.budget?.max ?? null),
      })}`;

  return {
    family,
    picks: results,
    note: relaxed ? RELAXED_NOTE : null,
    shopHref,
  };
};
