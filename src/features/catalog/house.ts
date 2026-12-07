import type { House } from "@/features/catalog/types";

/**
 * A house is a HawiliERP category. Its description carries the house facts
 * as "Key: Value" lines first, then a blank line, then the story:
 *
 *   Country: France
 *   Founded: 1998
 *   Summary: One or two sentences for cards and the home page.
 *
 *   First paragraph of the story…
 *
 *   Second paragraph…
 *
 * Every line is optional. A description with no keys is all story, and the
 * summary falls back to its first paragraph.
 */
export type RawCategory = {
  id: string | number;
  name?: string | null;
  slug?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  visible?: boolean | null;
  sortOrder?: number | null;
};

const FACT = /^(country|origin|founded|established|since|summary|tagline)\s*:\s*(.+)$/i;

export const parseHouseDescription = (description: string | null | undefined) => {
  const facts: Record<string, string> = {};
  const story: string[] = [];
  const blocks = (description ?? "").replace(/\r\n/g, "\n").split(/\n\s*\n/);

  for (const block of blocks) {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    const rest: string[] = [];
    for (const line of lines) {
      const match = line.match(FACT);
      if (match) facts[match[1].toLowerCase()] = match[2].trim();
      else rest.push(line);
    }
    if (rest.length) story.push(rest.join(" "));
  }

  const foundedRaw = facts.founded ?? facts.established ?? facts.since ?? "";
  const foundedMatch = foundedRaw.match(/\d{4}/);

  return {
    country: facts.country ?? facts.origin ?? null,
    founded: foundedMatch ? Number(foundedMatch[0]) : null,
    summary: facts.summary ?? facts.tagline ?? story[0] ?? "",
    story,
  };
};

export const houseFromCategory = (category: RawCategory): House => {
  const parsed = parseHouseDescription(category.description);
  return {
    id: String(category.id),
    slug: String(category.slug ?? category.id),
    name: String(category.name ?? ""),
    country: parsed.country,
    founded: parsed.founded,
    summary: parsed.summary,
    story: parsed.story,
    imageUrl: category.imageUrl || null,
    sortOrder: Number(category.sortOrder ?? 0),
    fragranceCount: 0,
  };
};
