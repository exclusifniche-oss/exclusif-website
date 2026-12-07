import { NextResponse, type NextRequest } from "next/server";
import { oauthNonceSetCookie } from "@/lib/server/bff/cookie-jar";
import { requestContext } from "@/lib/server/bff/proxy";
import { API_ENDPOINTS } from "@/services/api/endpoints";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Hands the browser to Google without ever leaving this host.
 *
 * The redirect goes to our OWN /api/v1 path, which the BFF proxies. Sending
 * the browser to the API origin instead left Laravel's session — and with it
 * the Socialite `state` — in host-only cookies for the API host, which a shop
 * on its own domain never sees again. The callback then had no state to match
 * and nobody ended up signed in.
 *
 * The nonce cookie is still set, and is now load-bearing rather than
 * belt-and-braces: it is the proxy's only proof that the cross-site callback
 * coming back from Google belongs to a flow that started here.
 */
export const GET = (request: NextRequest) => {
  const context = requestContext(request);
  const origin = `${context.secure ? "https" : "http"}://${context.host}`;

  const target = new URL(
    `/api/v1${API_ENDPOINTS.customerAuth.googleRedirect}`,
    origin,
  );
  target.searchParams.set("storefront", context.host);

  const response = NextResponse.redirect(target, 303);
  response.headers.append("set-cookie", oauthNonceSetCookie(context.secure));
  response.headers.set("cache-control", "no-store");
  return response;
};
