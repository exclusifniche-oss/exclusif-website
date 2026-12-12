/**
 * The sitemap, built from the catalogue HawiliERP publishes (only published
 * products ever reach it — the storefront API filters the rest). Up to
 * SITEMAP_LIMIT addresses it is one <urlset> at /sitemap.xml; beyond that
 * /sitemap.xml becomes an index of /sitemap/<n>.xml pages.
 */
import type { Catalog } from "@/features/catalog/types";

export const SITEMAP_LIMIT = 5000;
/** How long a built sitemap is kept and may be cached downstream. */
export const SITEMAP_TTL_SECONDS = 3600;

export type SitemapEntry = {
  path: string;
  lastModified?: string | null;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
};

const STATIC_PAGES: SitemapEntry[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/shop", changeFrequency: "daily", priority: 0.9 },
  { path: "/houses", changeFrequency: "weekly", priority: 0.8 },
  { path: "/authenticity", changeFrequency: "monthly", priority: 0.5 },
  { path: "/about", changeFrequency: "monthly", priority: 0.5 },
  { path: "/faq", changeFrequency: "monthly", priority: 0.4 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.4 },
  { path: "/policies", changeFrequency: "monthly", priority: 0.3 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.2 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.2 },
];

const latest = (dates: (string | null | undefined)[]): string | null =>
  dates
    .filter((d): d is string => Boolean(d && !Number.isNaN(Date.parse(d))))
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;

export const sitemapEntries = ({ houses, fragrances }: Catalog): SitemapEntry[] => {
  const listed = fragrances.filter((f) => f.sizes.length > 0);
  return [
    ...STATIC_PAGES,
    ...houses
      .filter((h) => listed.some((f) => f.house?.id === h.id))
      .map((h) => ({
        path: `/houses/${h.slug}`,
        lastModified: latest(listed.filter((f) => f.house?.id === h.id).map((f) => f.updatedAt)),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ...listed.map((f) => ({
      path: `/fragrance/${f.slug}`,
      lastModified: f.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
};

/** Whether a sitemap lists any product — one without is not worth keeping. */
export const hasProducts = (entries: SitemapEntry[]): boolean => entries.some((e) => e.path.startsWith("/fragrance/"));

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n';

export const renderUrlset = (entries: SitemapEntry[], origin: string): string =>
  `${HEAD}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries
    .map((e) =>
      [
        "<url>",
        `<loc>${escapeXml(new URL(e.path, origin).toString())}</loc>`,
        e.lastModified ? `<lastmod>${new Date(e.lastModified).toISOString()}</lastmod>` : "",
        `<changefreq>${e.changeFrequency}</changefreq>`,
        `<priority>${e.priority}</priority>`,
        "</url>",
      ].join(""),
    )
    .join("\n")}\n</urlset>\n`;

export const pageCount = (entries: SitemapEntry[]): number => Math.max(1, Math.ceil(entries.length / SITEMAP_LIMIT));

export const sitemapPage = (entries: SitemapEntry[], page: number): SitemapEntry[] =>
  entries.slice(page * SITEMAP_LIMIT, (page + 1) * SITEMAP_LIMIT);

export const renderIndex = (entries: SitemapEntry[], origin: string): string => {
  const pages = Array.from({ length: pageCount(entries) }, (_, page) => {
    const lastmod = latest(sitemapPage(entries, page).map((e) => e.lastModified));
    return [
      "<sitemap>",
      `<loc>${escapeXml(new URL(`/sitemap/${page}.xml`, origin).toString())}</loc>`,
      lastmod ? `<lastmod>${new Date(lastmod).toISOString()}</lastmod>` : "",
      "</sitemap>",
    ].join("");
  });
  return `${HEAD}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.join("\n")}\n</sitemapindex>\n`;
};

/** What /sitemap.xml answers: the urlset itself, or the index once it is too big. */
export const renderRootSitemap = (entries: SitemapEntry[], origin: string): string =>
  entries.length > SITEMAP_LIMIT ? renderIndex(entries, origin) : renderUrlset(entries, origin);
