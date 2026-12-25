import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { resetPublicReadCache } from "@/services/api/ssr-cache";
import { resetSettingsCache } from "@/services/content/content.service";
import { verifyRevalidation } from "@/lib/server/revalidate-signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Hawili says a product, price, stock level, category, delivery zone or
 * setting changed (Zurie's route, brought here 2026-12-25: a new way to pay
 * took up to 5 minutes to show): drop every cached shop read so the next
 * page shows it — within seconds, no redeploy. Signed with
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

  resetPublicReadCache();
  resetSettingsCache();
  revalidatePath("/", "layout");

  return NextResponse.json({ ok: true, refreshedAt: new Date().toISOString() });
}
