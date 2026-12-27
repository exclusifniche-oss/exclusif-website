/**
 * Search titles and descriptions. Google shows about 60 characters of a
 * title and 120–160 of a description, so every page's words are fitted here
 * rather than left to whatever length the data happens to have.
 */

/** The one hard-coded name: what every title ends with and JSON-LD calls us. */
export const BRAND_NAME = "Exclusif Niche";

export const HOME_TITLE = `${BRAND_NAME} – Authentic Niche Perfume in Tanzania`;

export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 120;
export const DESCRIPTION_MAX = 160;

const SUFFIX = ` | ${BRAND_NAME}`;

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/** Cut at a word boundary so the result, with "…", is at most `max` long. */
export const clip = (text: string, max: number): string => {
  const clean = squash(text);
  if (clean.length <= max) return clean;
  const room = clean.slice(0, max - 1);
  const lastSpace = room.lastIndexOf(" ");
  const cut = lastSpace > max * 0.5 ? room.slice(0, lastSpace) : room;
  return `${cut.replace(/[\s,;:–—-]+$/, "")}…`;
};

/** "<Page> | Exclusif Niche", the page part shortened when needed. */
export const pageTitle = (page: string): string => {
  const clean = squash(page);
  if (!clean) return HOME_TITLE;
  if (clean.toLowerCase().endsWith(SUFFIX.toLowerCase())) return clip(clean, TITLE_MAX);
  return `${clip(clean, TITLE_MAX - SUFFIX.length)}${SUFFIX}`;
};

/**
 * "<Product> by <House> – <size> | Exclusif Niche". When it will not fit,
 * the size goes first, then the house, then the name is shortened.
 */
export const productTitle = (name: string, house: string | null, size: string | null): string => {
  const room = TITLE_MAX - SUFFIX.length;
  const by = house ? ` by ${squash(house)}` : "";
  const sized = size ? ` – ${squash(size)}` : "";
  const candidates = [`${squash(name)}${by}${sized}`, `${squash(name)}${by}`, squash(name)];
  const fits = candidates.find((c) => c.length <= room);
  return `${fits ?? clip(squash(name), room)}${SUFFIX}`;
};

/**
 * A product's sizes as one short phrase: "50 ml", "10–100 ml", or the label.
 * Null — the title then has no size — while any size is only the "One size"
 * stand-in (its detail not read yet): a title never states a size nobody gave.
 */
export const sizePhrase = (sizes: { ml: number | null; label: string; placeholder?: boolean }[]): string | null => {
  if (sizes.some((s) => s.placeholder)) return null;
  const mls = [...new Set(sizes.map((s) => s.ml).filter((ml): ml is number => typeof ml === "number" && ml > 0))].sort(
    (a, b) => a - b,
  );
  if (mls.length === 1) return `${mls[0]} ml`;
  if (mls.length > 1) return `${mls[0]}–${mls[mls.length - 1]} ml`;
  return squash(sizes[0]?.label ?? "") || null;
};

const DESCRIPTION_FILLERS = [
  "Authentic niche and designer perfume, delivered across Tanzania.",
  `Shop with confidence at ${BRAND_NAME}, Dar es Salaam.`,
  "Fragrances chosen with care, house by house.",
];

/** 120–160 characters: long text is cut at a word, short text is topped up. */
export const fitDescription = (text: string | null | undefined, fillers: string[] = DESCRIPTION_FILLERS): string => {
  let out = squash(text ?? "");
  for (const filler of fillers) {
    if (out.length >= DESCRIPTION_MIN) break;
    const joined = out ? `${/[.!?…]$/.test(out) ? out : `${out}.`} ${filler}` : filler;
    out = joined;
  }
  return clip(out, DESCRIPTION_MAX);
};

/**
 * A product page's title. A SEO title typed in HawiliERP is used while it
 * fits whole; one that would be cut falls back to "<Product> by <House> –
 * <size>", so a clipped title never loses the house.
 */
export const productPageTitle = (
  seoTitle: string | null | undefined,
  name: string,
  house: string | null,
  sizes: { ml: number | null; label: string; placeholder?: boolean }[],
): string => {
  const own = squash(seoTitle ?? "");
  if (own) {
    const titled = own.toLowerCase().endsWith(SUFFIX.toLowerCase()) ? own : `${own}${SUFFIX}`;
    if (titled.length <= TITLE_MAX) return titled;
  }
  return productTitle(name, house, sizePhrase(sizes));
};
