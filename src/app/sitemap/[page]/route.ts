import { loadSitemap, xmlResponse } from "@/lib/server/sitemap-response";
import { pageCount, renderUrlset, sitemapPage } from "@/lib/sitemap";

export const dynamic = "force-dynamic";

/** /sitemap/<n>.xml — one page of the index once the site has more than 5,000 addresses. */
export async function GET(_request: Request, { params }: { params: Promise<{ page: string }> }) {
  const match = /^(\d+)\.xml$/.exec((await params).page);
  const { origin, entries, cacheable } = await loadSitemap();
  const page = match ? Number(match[1]) : -1;
  if (page < 0 || page >= pageCount(entries)) return xmlResponse("Not found", 404);
  return xmlResponse(renderUrlset(sitemapPage(entries, page), origin), 200, cacheable);
}
