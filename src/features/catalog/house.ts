import type { House, Segment } from "@/features/catalog/types";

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
  /** The group it sits in (Hawili's parent category), when it has one. */
  parentId?: string | number | null;
  parent?: { id?: string | number | null; name?: string | null; slug?: string | null } | null;
};

/** The house's group, or null — a parent with no name is no group at all. */
export const segmentFromCategory = (category: RawCategory): Segment | null => {
  const parent = category.parent;
  const name = String(parent?.name ?? "").trim();
  if (!parent || !name) return null;
  const id = String(parent.id ?? category.parentId ?? "");
  return { id, slug: String(parent.slug || id), name };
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

/**
 * The houses page's sections: each segment's houses under its name (the one
 * with most houses first), then the houses in none. With no segments at all,
 * one untitled section — the page as it always was.
 */
export const housesBySegment = <T extends Pick<House, "name" | "segment">>(
  houses: T[],
  ungroupedTitle: string,
): Array<{ title: string | null; houses: T[] }> => {
  const bySlug = new Map<string, { title: string; houses: T[] }>();
  const loose: T[] = [];
  for (const house of houses) {
    const segment = house.segment;
    if (!segment) {
      loose.push(house);
      continue;
    }
    const section = bySlug.get(segment.slug) ?? { title: segment.name, houses: [] };
    section.houses.push(house);
    bySlug.set(segment.slug, section);
  }
  if (bySlug.size === 0) return [{ title: null, houses }];
  const sections: Array<{ title: string | null; houses: T[] }> = [...bySlug.values()].sort(
    (a, b) => b.houses.length - a.houses.length || a.title.localeCompare(b.title),
  );
  if (loose.length) sections.push({ title: ungroupedTitle, houses: loose });
  return sections;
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
    segment: segmentFromCategory(category),
  };
};
