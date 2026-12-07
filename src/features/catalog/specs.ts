/**
 * Reads a product's `specifications` (HawiliERP stores them as a list of
 * strings) as a fragrance profile. Staff write one fact per line as
 * "Key: Value" in the product form, e.g.
 *
 *   Concentration: Eau de Parfum
 *   Family: Floral
 *   Gender: Unisex
 *   Size: 50 ml
 *   Top notes: Bergamot, Mandarin
 *   Heart notes: Orange Blossom, Iris
 *   Base notes: Sandalwood, White Musk
 *   Key notes: Orange Blossom, Iris, Sandalwood
 *   Longevity: 4          (1–5)
 *   Sillage: 3            (1–5)
 *   Seasons: Spring, Summer
 *   Best worn: Day and night
 *   Perfumer: Camille Aubert
 *   Launched: 2023
 *
 * Keys are matched without regard to case or spacing, and a few common
 * synonyms are accepted. Unknown lines are kept in `other` so nothing staff
 * typed disappears silently.
 */

export type SpecProfile = {
  concentration: string | null;
  family: string | null;
  gender: string | null;
  size: string | null;
  top: string[];
  heart: string[];
  base: string[];
  keyNotes: string[];
  longevity: number | null;
  sillage: number | null;
  seasons: string[];
  bestWorn: string | null;
  perfumer: string | null;
  year: number | null;
  other: Array<{ key: string; value: string }>;
};

type Field = Exclude<keyof SpecProfile, "other">;

const KEY_ALIASES: Record<string, Field> = {
  concentration: "concentration",
  type: "concentration",
  family: "family",
  scentfamily: "family",
  olfactivefamily: "family",
  gender: "gender",
  for: "gender",
  size: "size",
  volume: "size",
  topnotes: "top",
  top: "top",
  heartnotes: "heart",
  heart: "heart",
  middlenotes: "heart",
  middle: "heart",
  basenotes: "base",
  base: "base",
  keynotes: "keyNotes",
  notes: "keyNotes",
  longevity: "longevity",
  sillage: "sillage",
  projection: "sillage",
  season: "seasons",
  seasons: "seasons",
  bestworn: "bestWorn",
  time: "bestWorn",
  perfumer: "perfumer",
  nose: "perfumer",
  launched: "year",
  year: "year",
  released: "year",
};

const LIST_FIELDS = new Set<Field>(["top", "heart", "base", "keyNotes", "seasons"]);

const normalizeKey = (key: string) => key.toLowerCase().replace(/[^a-z]/g, "");

export const splitList = (value: string): string[] =>
  value
    .split(/[,;·•|]/)
    .map((part) => part.trim())
    .filter(Boolean);

const scale = (value: string): number | null => {
  const match = value.match(/\d+(\.\d+)?/);
  if (!match) return null;
  const n = Math.round(Number(match[0]));
  return n >= 1 && n <= 5 ? n : null;
};

const year = (value: string): number | null => {
  const match = value.match(/\b(1[89]\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : null;
};

export const emptySpecProfile = (): SpecProfile => ({
  concentration: null,
  family: null,
  gender: null,
  size: null,
  top: [],
  heart: [],
  base: [],
  keyNotes: [],
  longevity: null,
  sillage: null,
  seasons: [],
  bestWorn: null,
  perfumer: null,
  year: null,
  other: [],
});

export const parseSpecifications = (lines: unknown): SpecProfile => {
  const profile = emptySpecProfile();
  if (!Array.isArray(lines)) return profile;

  for (const raw of lines) {
    if (typeof raw !== "string") continue;
    const line = raw.trim();
    const colon = line.indexOf(":");
    if (colon <= 0) {
      if (line) profile.other.push({ key: "", value: line });
      continue;
    }
    const key = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    if (!value) continue;
    const field = KEY_ALIASES[normalizeKey(key)];
    if (!field) {
      profile.other.push({ key, value });
      continue;
    }
    if (LIST_FIELDS.has(field)) {
      (profile[field] as string[]) = splitList(value);
    } else if (field === "longevity" || field === "sillage") {
      profile[field] = scale(value);
    } else if (field === "year") {
      profile.year = year(value);
    } else {
      (profile[field] as string | null) = value;
    }
  }

  return profile;
};

/** "50 ml", "50ml", "Travel spray 10 mL" → 50 / 10; null when no volume. */
export const parseMl = (label: string | null | undefined): number | null => {
  if (!label) return null;
  const match = label.match(/(\d+(?:\.\d+)?)\s*ml\b/i);
  return match ? Number(match[1]) : null;
};

export const slugify = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
