import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { expireAllPublicReads } from "@/services/api/ssr-cache";
import { markDetailsStale } from "@/services/catalog/product-details";
import { resetSettingsCache } from "@/services/content/content.service";
import { verifyRevalidation } from "@/lib/server/revalidate-signature";

export const runtime = "nodejs";

/** A cached read is read again at most this often, however often Hawili calls. */
const REREAD_AT_MOST_EVERY_MS = 10_000;
export const dynamic = "force-dynamic";

/**
 * Hawili says a product, price, stock level, category, delivery zone or
 * setting changed (Zurie's route, brought here 2026-12-25: a new way to pay
 * took up to 5 minutes to show): every cached shop read is due again, so
 * the next page shows the change — within seconds, no redeploy. Due, not
 * dropped (2026-12-27): Hawili sends this on every stock movement, and a
 * re-read that fails must still answer with the last copy, never with a
 * half-empty page. Signed with
 * STOREFRONT_REVALIDATE_SECRET (the same value as the backend's); anything
 * unsigned or stale is a 401.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { host?: unknown };
  const domain = typeof body.host === "string" ? body.host.toLowerCase() : "";
  const ok = verifyRevalidation({
    secret: process.env.STOREFRONT_REVALIDATE_SECRET,
    timestamp: request.headers.get("x-revalidate-timestamp"),
    signature: request.headers.get("x-revalidate-signature"),
    domain,
  });
  if (!ok) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  expireAllPublicReads(REREAD_AT_MOST_EVERY_MS);
  markDetailsStale();
  resetSettingsCache();
  revalidatePath("/", "layout");

  return NextResponse.json({ ok: true, refreshedAt: new Date().toISOString() });
}
