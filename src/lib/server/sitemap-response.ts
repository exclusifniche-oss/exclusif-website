import "server-only";
import { getRequestOrigin } from "@/lib/site-origin";
import { SITEMAP_TTL_SECONDS, hasProducts, sitemapEntries, type SitemapEntry } from "@/lib/sitemap";
import { getCatalog } from "@/services/catalog/catalog.service";

// Built at most once an hour per host: the catalogue does not change by the minute.
// A catalogue with no products — the API failed (getCatalog answers empty) or
// nothing is published yet — is never kept: the next request asks again.
const built = new Map<string, { entries: SitemapEntry[]; expiresAt: number }>();

export type LoadedSitemap = { origin: string; entries: SitemapEntry[]; cacheable: boolean };

export const loadSitemap = async (): Promise<LoadedSitemap> => {
  const origin = await getRequestOrigin();
  const hit = built.get(origin);
  if (hit && hit.expiresAt > Date.now()) return { origin, entries: hit.entries, cacheable: true };
  const catalog = await getCatalog();
  const entries = sitemapEntries(catalog);
  const cacheable = hasProducts(entries);
  if (cacheable) built.set(origin, { entries, expiresAt: Date.now() + SITEMAP_TTL_SECONDS * 1000 });
  else built.delete(origin);
  return { origin, entries, cacheable };
};

export const xmlResponse = (body: string, status = 200, cacheable = true): Response =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control":
        cacheable && status === 200
          ? `public, max-age=${SITEMAP_TTL_SECONDS}, s-maxage=${SITEMAP_TTL_SECONDS}`
          : "no-store",
    },
  });
