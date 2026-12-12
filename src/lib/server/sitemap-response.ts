import "server-only";
import { getRequestOrigin } from "@/lib/site-origin";
import { SITEMAP_TTL_SECONDS, sitemapEntries, type SitemapEntry } from "@/lib/sitemap";
import { getCatalog } from "@/services/catalog/catalog.service";

// Built at most once an hour per host: the catalogue does not change by the minute.
const built = new Map<string, { entries: SitemapEntry[]; expiresAt: number }>();

export const loadSitemap = async (): Promise<{ origin: string; entries: SitemapEntry[] }> => {
  const origin = await getRequestOrigin();
  const hit = built.get(origin);
  if (hit && hit.expiresAt > Date.now()) return { origin, entries: hit.entries };
  const entries = sitemapEntries(await getCatalog());
  built.set(origin, { entries, expiresAt: Date.now() + SITEMAP_TTL_SECONDS * 1000 });
  return { origin, entries };
};

export const xmlResponse = (body: string, status = 200): Response =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": `public, max-age=${SITEMAP_TTL_SECONDS}, s-maxage=${SITEMAP_TTL_SECONDS}`,
    },
  });
