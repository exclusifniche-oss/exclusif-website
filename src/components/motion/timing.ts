/** The one rhythm every entry on the site moves to (see reveal.tsx). */
export const RISE_PX = 10;
export const DURATION_MS = 450;
export const STAGGER_MS = 60;
/** A long batch (a whole grid scrolled past) never waits more than this many steps. */
export const MAX_STEPS = 6;
export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** The delay for each element arriving in one batch, in reading order. */
export const staggerDelays = (count: number): number[] =>
  Array.from(
    { length: count },
    (_, index) => Math.min(index, MAX_STEPS) * STAGGER_MS,
  );
