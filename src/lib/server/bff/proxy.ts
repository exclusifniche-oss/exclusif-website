import { NextResponse, type NextRequest } from "next/server";
import { API_ORIGIN } from "@/services/api/config";
import {
  applySetCookies,
  hostMayHoldLegacyCookies,
  jarSetCookieHeader,
  jarToCookieHeader,
  jarXsrfToken,
  legacyAdoptionOpen,
  legacyCookieDeletions,
  legacyLaravelCookies,
  normalizeHost,
  oauthNonceClearCookie,
  oauthNonceCookieName,
  parseCookieHeader,
  readJar,
  type Jar,
} from "./cookie-jar";

const UPSTREAM_HEADERS_TIMEOUT_MS = 60_000;
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * The paths an OAuth provider sends the browser back to. Fixed by what is
 * registered with the provider (GOOGLE_REDIRECT_URI), not by anything this
 * app calls, which is why they are written out here rather than in endpoints.
 */
const OAUTH_CALLBACK_PATHS = new Set([
  "auth/google/callback",
  "customer/auth/google/callback",
]);

const maxBodyBytes = () => {
  const configured = Number(process.env.BFF_MAX_BODY_BYTES);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : 50 * 1024 * 1024;
};

const FORWARDED_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "content-type",
  "idempotency-key",
  "user-agent",
  "x-requested-with",
  "x-timezone",
];

const DROPPED_RESPONSE_HEADERS = new Set([
  "set-cookie",
  "content-encoding",
  "content-length",
  "transfer-encoding",
  "connection",
  "keep-alive",
  "strict-transport-security",
  "access-control-allow-origin",
  "access-control-allow-credentials",
  "access-control-allow-methods",
  "access-control-allow-headers",
  "access-control-expose-headers",
  "access-control-max-age",
]);

export type RequestContext = {
  host: string;
  secure: boolean;
  forwardedFor: string | null;
};

const isLocalHost = (host: string) =>
  /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);

export const requestContext = (request: NextRequest): RequestContext => {
  const firstValue = (value: string | null) =>
    value ? value.split(",")[0].trim() : "";
  const host = normalizeHost(
    firstValue(request.headers.get("x-forwarded-host")) ||
      firstValue(request.headers.get("host")) ||
      request.nextUrl.host,
  );
  const proto =
    firstValue(request.headers.get("x-forwarded-proto")) ||
    request.nextUrl.protocol.replace(":", "");

  return {
    host,
    secure:
      proto === "https" ||
      (process.env.NODE_ENV === "production" && !isLocalHost(host)),
    forwardedFor:
      request.headers.get("x-forwarded-for") ??
      request.headers.get("x-real-ip"),
  };
};

const statefulOrigin = () =>
  (
    // This shop's own domain (it has one of its own, the owner 2026-12-07):
    // never Zuriè's, which the shared BFF used to default to.
    process.env.BFF_STATEFUL_ORIGIN ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.NODE_ENV === "production"
      ? "https://exclusifniche.co.tz"
      : "http://localhost:3000")
  ).replace(/\/+$/, "");

const fetchSite = (request: NextRequest) =>
  request.headers.get("sec-fetch-site");

/**
 * A finished OAuth sign-in arrives as a cross-site GET navigation from the
 * provider, so `isFromThisSite` rightly says no — yet it still has to carry
 * the session, or Laravel cannot match the `state` it stored when the flow
 * started, and the sign-in fails for everyone.
 *
 * What makes it safe to make an exception is the nonce cookie: HttpOnly,
 * SameSite=Lax and ten minutes long, set only by this site's /api/bff/google.
 * No third-party page can read or forge one, so its presence means this
 * browser began a sign-in here. The exception is narrowed further to GET,
 * to a top-level navigation, and to the two callback paths themselves — and
 * it grants nothing that `state` does not still have to agree with.
 */
const isOauthCallbackReturn = (
  request: NextRequest,
  context: RequestContext,
  path: string,
) =>
  request.method === "GET" &&
  OAUTH_CALLBACK_PATHS.has(path) &&
  request.headers.get("sec-fetch-mode") === "navigate" &&
  parseCookieHeader(request.headers.get("cookie")).has(
    oauthNonceCookieName(context.secure),
  );

const isFromThisSite = (request: NextRequest, context: RequestContext) => {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return normalizeHost(new URL(origin).host) === context.host;
    } catch {
      return false;
    }
  }
  const site = fetchSite(request);
  return !site || site === "same-origin" || site === "none";
};

const upstreamHeaders = (
  request: NextRequest | null,
  jar: Jar,
  context: RequestContext,
  withXsrf: boolean,
): Headers => {
  const headers = new Headers();
  if (request) {
    for (const name of FORWARDED_REQUEST_HEADERS) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
  }
  if (!headers.has("accept")) headers.set("accept", "application/json");

  const cookie = jarToCookieHeader(jar);
  if (cookie) headers.set("cookie", cookie);
  const xsrf = withXsrf ? jarXsrfToken(jar) : null;
  if (xsrf) headers.set("x-xsrf-token", xsrf);

  const origin = statefulOrigin();
  headers.set("origin", origin);
  headers.set("referer", `${origin}/`);
  headers.set("x-storefront-host", context.host);
  headers.set("x-forwarded-host", context.host);
  headers.set("x-forwarded-proto", context.secure ? "https" : "http");
  if (context.forwardedFor)
    headers.set("x-forwarded-for", context.forwardedFor);

  return headers;
};

const fetchUpstream = async (
  url: string,
  init: RequestInit,
  clientSignal: AbortSignal | null,
): Promise<Response> => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  clientSignal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, UPSTREAM_HEADERS_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      redirect: "manual",
      cache: "no-store",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
};

const refreshCsrf = async (
  jar: Jar,
  context: RequestContext,
  clientSignal: AbortSignal | null,
): Promise<Jar> => {
  const response = await fetchUpstream(
    `${API_ORIGIN}/sanctum/csrf-cookie`,
    { headers: upstreamHeaders(null, jar, context, false) },
    clientSignal,
  );
  await response.body?.cancel();
  return applySetCookies(jar, response.headers.getSetCookie());
};

class BodyTooLargeError extends Error {}

const readBody = async (request: NextRequest): Promise<ArrayBuffer> => {
  const limit = maxBodyBytes();
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) {
    throw new BodyTooLargeError();
  }
  if (!request.body) return new ArrayBuffer(0);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body.buffer;
};

const errorResponse = (status: number, message: string) =>
  NextResponse.json({ success: false, message }, { status });

export const proxyToApi = async (
  request: NextRequest,
  pathSegments: string[],
): Promise<Response> => {
  const method = request.method.toUpperCase();
  const context = requestContext(request);
  const mutating = MUTATING_METHODS.has(method);

  if (
    pathSegments.length === 0 ||
    pathSegments.some(
      (segment) =>
        segment === ".." || segment === "." || segment.includes("\\"),
    )
  ) {
    return errorResponse(400, "Invalid API path.");
  }

  const fromThisSite = isFromThisSite(request, context);
  if (mutating && !fromThisSite) {
    return errorResponse(
      403,
      "This request came from another site and was refused.",
    );
  }
  const oauthReturn =
    !fromThisSite &&
    isOauthCallbackReturn(request, context, pathSegments.join("/"));
  const credentialed = fromThisSite || oauthReturn;

  const cookieHeader = request.headers.get("cookie");
  const { present: jarPresent, jar: storedJar } = readJar(
    cookieHeader,
    context.secure,
    context.host,
  );
  const adoptedLegacy: Jar =
    credentialed &&
    !jarPresent &&
    legacyAdoptionOpen() &&
    hostMayHoldLegacyCookies(context.host)
      ? legacyLaravelCookies(cookieHeader)
      : {};
  let jar: Jar = credentialed ? { ...storedJar, ...adoptedLegacy } : {};

  let body: ArrayBuffer | undefined;
  if (method !== "GET" && method !== "HEAD") {
    try {
      body = await readBody(request);
    } catch (error) {
      if (error instanceof BodyTooLargeError) {
        return errorResponse(413, "That upload is too large.");
      }
      throw error;
    }
  }

  const url = `${API_ORIGIN}/api/v1/${pathSegments
    .map((segment) => encodeURIComponent(segment))
    .join("/")}${request.nextUrl.search}`;
  const send = () =>
    fetchUpstream(
      url,
      {
        method,
        headers: upstreamHeaders(request, jar, context, mutating),
        body,
      },
      request.signal,
    );

  let upstream: Response;
  try {
    if (mutating && !jarXsrfToken(jar)) {
      jar = await refreshCsrf(jar, context, request.signal);
    }
    upstream = await send();
    if (upstream.status === 419 && mutating) {
      await upstream.body?.cancel();
      jar = applySetCookies(jar, upstream.headers.getSetCookie());
      jar = await refreshCsrf(jar, context, request.signal);
      upstream = await send();
    }
  } catch (error) {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    console.error(
      "[bff] upstream request failed",
      method,
      `/api/v1/${pathSegments.join("/")}`,
      error,
    );
    return errorResponse(
      502,
      "The server could not be reached. Please try again.",
    );
  }

  const headers = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!DROPPED_RESPONSE_HEADERS.has(key.toLowerCase()))
      headers.set(key, value);
  });
  // A redirect from Laravel must never hand the browser the backend's
  // address: backend paths become relative, this site's own absolute URLs
  // become relative too, and anywhere else is dropped.
  const location = headers.get("location");
  if (location) {
    if (location.startsWith(`${API_ORIGIN}/`)) {
      headers.set("location", location.slice(API_ORIGIN.length));
    } else if (/^https?:\/\//i.test(location)) {
      try {
        const url = new URL(location);
        if (normalizeHost(url.host) === context.host) {
          headers.set("location", url.pathname + url.search + url.hash);
        } else {
          headers.delete("location");
        }
      } catch {
        headers.delete("location");
      }
    }
  }

  if (credentialed) {
    jar = applySetCookies(jar, upstream.headers.getSetCookie());
    if (jarPresent || Object.keys(jar).length > 0) {
      headers.append(
        "set-cookie",
        jarSetCookieHeader(jar, context.secure, context.host),
      );
    }
    for (const deletion of legacyCookieDeletions(
      Object.keys(adoptedLegacy),
      context.host,
    )) {
      headers.append("set-cookie", deletion);
    }
  }

  if (oauthReturn) {
    // Single use: the callback has been answered, so the proof it needed is
    // spent. It would expire on its own, but not for another ten minutes.
    headers.append("set-cookie", oauthNonceClearCookie(context.secure));
  }

  const noBody =
    method === "HEAD" || upstream.status === 204 || upstream.status === 304;
  return new Response(noBody ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
};
