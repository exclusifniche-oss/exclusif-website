import { loadSitemap, xmlResponse } from "@/lib/server/sitemap-response";
import { renderRootSitemap } from "@/lib/sitemap";

export const dynamic = "force-dynamic";

export async function GET() {
  const { origin, entries, cacheable } = await loadSitemap();
  return xmlResponse(renderRootSitemap(entries, origin), 200, cacheable);
}
