import { serializeLd } from "@/lib/structured-data";

/** schema.org data for search engines, rendered on the server. */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeLd(data) }} />;
}
