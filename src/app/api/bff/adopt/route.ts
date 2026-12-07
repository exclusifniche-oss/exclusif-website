import { NextResponse, type NextRequest } from "next/server";
import {
  hasSessionCookie,
  hostMayHoldLegacyCookies,
  jarSetCookieHeader,
  legacyCookieDeletions,
  legacyLaravelCookies,
  oauthNonceClearCookie,
  oauthNonceCookieName,
  parseCookieHeader,
  readJar,
} from "@/lib/server/bff/cookie-jar";
import { requestContext } from "@/lib/server/bff/proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (request: NextRequest) => {
  const context = requestContext(request);
  const origin = `${context.secure ? "https" : "http"}://${context.host}`;

  let target = new URL("/account", origin);
  try {
    const requested = new URL(
      request.nextUrl.searchParams.get("next") ?? "/account",
      origin,
    );
    if (requested.origin === target.origin) target = requested;
  } catch {}

  const response = NextResponse.redirect(target, 303);
  response.headers.set("cache-control", "no-store");

  const cookieHeader = request.headers.get("cookie");
  const startedHere = parseCookieHeader(cookieHeader).has(
    oauthNonceCookieName(context.secure),
  );
  const site = request.headers.get("sec-fetch-site");
  const fromThisSite = !site || site === "same-origin";
  if (!startedHere || !fromThisSite) {
    return response;
  }
  response.headers.append("set-cookie", oauthNonceClearCookie(context.secure));

  if (!hostMayHoldLegacyCookies(context.host)) {
    return response;
  }
  const legacy = legacyLaravelCookies(cookieHeader);
  if (!hasSessionCookie(legacy)) {
    return response;
  }

  const { jar } = readJar(cookieHeader, context.secure, context.host);
  response.headers.append(
    "set-cookie",
    jarSetCookieHeader({ ...jar, ...legacy }, context.secure, context.host),
  );
  for (const deletion of legacyCookieDeletions(
    Object.keys(legacy),
    context.host,
  )) {
    response.headers.append("set-cookie", deletion);
  }

  return response;
};
