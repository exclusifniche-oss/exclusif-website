import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  applySetCookies,
  isLaravelCookieName,
  jarSetCookieHeader,
  jarXsrfToken,
  legacyAdoptionOpen,
  legacyCookieDeletions,
  legacyLaravelCookies,
  readJar,
  sealJar,
  type Jar,
} from "./cookie-jar";
import { proxyToApi } from "./proxy";
import { API_ORIGIN } from "@/services/api/config";
import { GET as adopt } from "@/app/api/bff/adopt/route";
import { GET as startGoogle } from "@/app/api/bff/google/route";

const SECRET = "test-secret-test-secret-test-secret-0123456789";
const STORE = "shop.zurie.co.tz";

beforeEach(() => {
  process.env.BFF_SESSION_SECRET = SECRET;
  process.env.BFF_LEGACY_COOKIE_DOMAIN = "zurie.co.tz";
  delete process.env.BFF_LEGACY_ADOPTION_UNTIL;
  delete process.env.BFF_LARAVEL_SESSION_COOKIE;
  delete process.env.BFF_MAX_BODY_BYTES;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const jarCookie = (jar: Jar, host = STORE) =>
  `__Host-hawili_sid=${sealJar(jar, host)}`;

const jarFrom = (response: Response, host = STORE): Jar | null => {
  const header = response.headers
    .getSetCookie()
    .find((value) => value.startsWith("__Host-hawili_sid="));
  return header ? readJar(header.split(";")[0], true, host).jar : null;
};

const upstreamResponse = (
  body: unknown,
  { status = 200, setCookies = [] as string[] } = {},
) => {
  const headers = new Headers({ "content-type": "application/json" });
  for (const cookie of setCookies) headers.append("set-cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
};

const request = (
  path: string,
  init: {
    method?: string;
    cookie?: string;
    origin?: string;
    site?: string;
    mode?: string;
    body?: string;
    host?: string;
    contentLength?: string;
  } = {},
) => {
  const host = init.host ?? STORE;
  const headers = new Headers({ host, "x-forwarded-proto": "https" });
  if (init.cookie) headers.set("cookie", init.cookie);
  if (init.origin) headers.set("origin", init.origin);
  if (init.site) headers.set("sec-fetch-site", init.site);
  if (init.mode) headers.set("sec-fetch-mode", init.mode);
  if (init.body) headers.set("content-type", "application/json");
  if (init.contentLength) headers.set("content-length", init.contentLength);
  return new NextRequest(`https://${host}/${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body,
  });
};

const sentHeaders = (fetchMock: ReturnType<typeof vi.fn>, call = 0) =>
  new Headers(
    (fetchMock.mock.calls[call] as unknown as [string, RequestInit])[1].headers,
  );

describe("cookie jar", () => {
  it("round-trips and rejects tampering", () => {
    const sealed = sealJar({ "laravel-session": { v: "abc" } }, STORE);
    expect(readJar(`__Host-hawili_sid=${sealed}`, true, STORE)).toEqual({
      present: true,
      jar: { "laravel-session": { v: "abc" } },
    });
    const tampered = `${sealed.slice(0, -2)}${sealed.endsWith("A") ? "B" : "A"}A`;
    expect(readJar(`__Host-hawili_sid=${tampered}`, true, STORE)).toEqual({
      present: true,
      jar: {},
    });
  });

  it("is bound to its host and its secret", () => {
    const sealed = sealJar({ "laravel-session": { v: "abc" } }, STORE);
    expect(
      readJar(`__Host-hawili_sid=${sealed}`, true, "other.zurie.co.tz").jar,
    ).toEqual({});
    process.env.BFF_SESSION_SECRET =
      "another-secret-another-secret-another-secret";
    expect(readJar(`__Host-hawili_sid=${sealed}`, true, STORE).jar).toEqual({});
  });

  it("ignores an unprefixed jar cookie on HTTPS", () => {
    const sealed = sealJar({ "laravel-session": { v: "abc" } }, STORE);
    expect(readJar(`hawili_sid=${sealed}`, true, STORE)).toEqual({
      present: false,
      jar: {},
    });
  });

  it("applies Laravel's Set-Cookie headers, including deletions", () => {
    const jar = applySetCookies(
      { old: { v: "1" }, remember_web_x: { v: "r" } },
      [
        "laravel-session=s1; expires=Fri, 01 Jan 2100 00:00:00 GMT; path=/; domain=.zurie.co.tz; httponly",
        "XSRF-TOKEN=a%3Db; max-age=7200; path=/",
        "old=deleted; expires=Thu, 01 Jan 1970 00:00:00 GMT",
        "remember_web_x=; max-age=0",
      ],
    );
    expect(Object.keys(jar).sort()).toEqual(["XSRF-TOKEN", "laravel-session"]);
    expect(jar["laravel-session"].v).toBe("s1");
    expect(jarXsrfToken(jar)).toBe("a=b");
  });

  it("lets Max-Age win over Expires whatever the order", () => {
    const jar = applySetCookies({}, [
      "a=1; Max-Age=0; Expires=Fri, 01 Jan 2100 00:00:00 GMT",
    ]);
    expect(jar).toEqual({});
  });

  it("knows Laravel's cookie names, both session spellings included", () => {
    expect(isLaravelCookieName("laravel-session")).toBe(true);
    expect(isLaravelCookieName("laravel_session")).toBe(true);
    expect(isLaravelCookieName("XSRF-TOKEN")).toBe(true);
    expect(
      isLaravelCookieName(
        "remember_customer_59ba36addc2b2f9401580f014c7f58ea4e30989d",
      ),
    ).toBe(true);
    expect(isLaravelCookieName("remember_me")).toBe(false);
    expect(isLaravelCookieName("_ga")).toBe(false);
    expect(
      Object.keys(
        legacyLaravelCookies(
          "_ga=GA1; laravel-session=s; XSRF-TOKEN=x; theme=dark",
        ),
      ).sort(),
    ).toEqual(["XSRF-TOKEN", "laravel-session"]);
  });

  it("deletes adopted cookies on Laravel's domain only", () => {
    expect(legacyCookieDeletions(["laravel-session"], STORE)).toEqual([
      "laravel-session=; Max-Age=0; Path=/",
      "laravel-session=; Max-Age=0; Path=/; Domain=zurie.co.tz",
    ]);
    expect(
      legacyCookieDeletions(["laravel-session"], "shop.acme.co.tz"),
    ).toEqual(["laravel-session=; Max-Age=0; Path=/"]);
  });

  it("closes the migration window after its date", () => {
    process.env.BFF_LEGACY_ADOPTION_UNTIL = "2026-01-01T00:00:00Z";
    expect(legacyAdoptionOpen(Date.parse("2026-06-01T00:00:00Z"))).toBe(false);
    expect(legacyAdoptionOpen(Date.parse("2025-12-01T00:00:00Z"))).toBe(true);
  });

  it("clears the cookie when the jar is empty", () => {
    expect(jarSetCookieHeader({}, true, STORE)).toContain("Max-Age=0");
  });
});

describe("BFF proxy", () => {
  it("sends the jar's cookies to Laravel and never relays Laravel's Set-Cookie", async () => {
    const fetchMock = vi.fn(async () =>
      upstreamResponse(
        { data: { id: 1 } },
        {
          setCookies: [
            "laravel-session=s2; path=/; domain=.zurie.co.tz; httponly",
          ],
        },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await proxyToApi(
      request("api/v1/auth/user?x=1", {
        cookie: `${jarCookie({ "laravel-session": { v: "s1" } })}; _ga=GA1`,
        site: "same-origin",
      }),
      ["auth", "user"],
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/auth\/user\?x=1$/);
    const sent = sentHeaders(fetchMock);
    expect(sent.get("cookie")).toBe("laravel-session=s1");
    expect(sent.get("x-storefront-host")).toBe(STORE);
    expect(sent.get("x-xsrf-token")).toBeNull();
    expect(sent.get("sec-fetch-site")).toBeNull();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { id: 1 } });
    const cookies = response.headers.getSetCookie();
    expect(cookies.some((value) => value.startsWith("laravel-session="))).toBe(
      false,
    );
    expect(jarFrom(response)).toEqual({ "laravel-session": { v: "s2" } });
  });

  it("fetches a CSRF token before the first save and sends it decoded", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.endsWith("/sanctum/csrf-cookie")
        ? new Response(null, {
            status: 204,
            headers: [["set-cookie", "XSRF-TOKEN=t%3D1; path=/"]],
          })
        : upstreamResponse({ success: true }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await proxyToApi(
      request("api/v1/orders", {
        method: "POST",
        cookie: jarCookie({ "laravel-session": { v: "s1" } }),
        origin: `https://${STORE}`,
        body: JSON.stringify({ a: 1 }),
      }),
      ["orders"],
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sentHeaders(fetchMock, 1).get("x-xsrf-token")).toBe("t=1");
    const [, init] = fetchMock.mock.calls[1] as unknown as [
      string,
      RequestInit,
    ];
    expect(new TextDecoder().decode(init.body as ArrayBuffer)).toBe('{"a":1}');
  });

  it("retries once with a fresh token after a 419", async () => {
    let saves = 0;
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith("/sanctum/csrf-cookie")) {
        return new Response(null, {
          status: 204,
          headers: [["set-cookie", "XSRF-TOKEN=fresh; path=/"]],
        });
      }
      saves += 1;
      return saves === 1
        ? upstreamResponse({ message: "CSRF token mismatch." }, { status: 419 })
        : upstreamResponse({ success: true });
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await proxyToApi(
      request("api/v1/orders", {
        method: "POST",
        cookie: jarCookie({
          "laravel-session": { v: "s" },
          "XSRF-TOKEN": { v: "stale" },
        }),
        origin: `https://${STORE}`,
        body: "{}",
      }),
      ["orders"],
    );

    expect(response.status).toBe(200);
    expect(saves).toBe(2);
  });

  it("refuses a save from another site without calling Laravel", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    for (const init of [
      { origin: "https://evil.example" },
      { origin: "https://admin.zurie.co.tz" },
      { site: "cross-site" },
    ]) {
      const response = await proxyToApi(
        request("api/v1/orders", {
          method: "POST",
          cookie: jarCookie({ "laravel-session": { v: "s" } }),
          body: "{}",
          ...init,
        }),
        ["orders"],
      );
      expect(response.status).toBe(403);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends a read from another site without the session and leaves the jar alone", async () => {
    const fetchMock = vi.fn(async () =>
      upstreamResponse(
        { data: null },
        { setCookies: ["laravel-session=fresh; path=/"] },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await proxyToApi(
      request("api/v1/auth/user", {
        cookie: jarCookie({ "laravel-session": { v: "mine" } }),
        site: "cross-site",
      }),
      ["auth", "user"],
    );

    expect(sentHeaders(fetchMock).get("cookie")).toBeNull();
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("refuses an oversized body before reading it", async () => {
    process.env.BFF_MAX_BODY_BYTES = "10";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const declared = await proxyToApi(
      request("api/v1/media", {
        method: "POST",
        origin: `https://${STORE}`,
        body: "x".repeat(5),
        contentLength: "999999999",
      }),
      ["media"],
    );
    expect(declared.status).toBe(413);

    const actual = await proxyToApi(
      request("api/v1/media", {
        method: "POST",
        origin: `https://${STORE}`,
        body: "x".repeat(50),
      }),
      ["media"],
    );
    expect(actual.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps a pre-BFF browser session and removes the old cookies", async () => {
    const fetchMock = vi.fn(async () => upstreamResponse({ data: null }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await proxyToApi(
      request("api/v1/auth/user", {
        cookie: "laravel-session=legacy; XSRF-TOKEN=x; _ga=1",
        site: "same-origin",
      }),
      ["auth", "user"],
    );

    expect(sentHeaders(fetchMock).get("cookie")).toBe(
      "laravel-session=legacy; XSRF-TOKEN=x",
    );
    expect(jarFrom(response)).toEqual({
      "laravel-session": { v: "legacy" },
      "XSRF-TOKEN": { v: "x" },
    });
    expect(response.headers.getSetCookie()).toContain(
      "laravel-session=; Max-Age=0; Path=/; Domain=zurie.co.tz",
    );
  });

  it("never adopts browser cookies on a store's own domain", async () => {
    const fetchMock = vi.fn(async () => upstreamResponse({ data: null }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await proxyToApi(
      request("api/v1/auth/user", {
        host: "shop.acme.co.tz",
        cookie: "acme-session=theirs; XSRF-TOKEN=theirs",
      }),
      ["auth", "user"],
    );

    expect(sentHeaders(fetchMock).get("cookie")).toBeNull();
    expect(
      response.headers
        .getSetCookie()
        .some((value) => value.startsWith("acme-session=")),
    ).toBe(false);
  });

  it("never adopts once a jar exists, even an unreadable one", async () => {
    const fetchMock = vi.fn(async () => upstreamResponse({ data: null }));
    vi.stubGlobal("fetch", fetchMock);

    await proxyToApi(
      request("api/v1/auth/user", {
        cookie: `${jarCookie({ "laravel-session": { v: "jar" } })}; laravel-session=stray`,
      }),
      ["auth", "user"],
    );
    expect(sentHeaders(fetchMock, 0).get("cookie")).toBe("laravel-session=jar");

    await proxyToApi(
      request("api/v1/auth/user", {
        cookie: "__Host-hawili_sid=garbage; laravel-session=injected",
      }),
      ["auth", "user"],
    );
    expect(sentHeaders(fetchMock, 1).get("cookie")).toBeNull();
  });

  it("rejects path traversal", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await proxyToApi(request("api/v1/x"), ["..", "storage"]);
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("Google sign-in hand-over", () => {
  const nonce = "__Host-hawili_oauth=n0nce";

  it("starts with a one-time marker cookie, on this host", () => {
    const response = startGoogle(request("api/bff/google"));
    expect(response.status).toBe(303);
    const target = new URL(response.headers.get("location") ?? "");
    expect(target.origin).toBe(`https://${STORE}`);
    expect(target.pathname).toBe("/api/v1/customer/auth/google/redirect");
    expect(target.searchParams.get("storefront")).toBe("shop.zurie.co.tz");
    expect(response.headers.getSetCookie()[0]).toMatch(
      /^__Host-hawili_oauth=[\w-]+; Max-Age=600; Path=\/; HttpOnly; SameSite=Lax; Secure$/,
    );
  });

  it("keeps the browser on this host rather than the API origin", () => {
    const target = new URL(
      startGoogle(
        request("api/bff/google", { host: "zurie.co.tz" }),
      ).headers.get("location") ?? "",
    );
    expect(target.host).toBe("zurie.co.tz");
    expect(target.host).not.toBe(new URL(API_ORIGIN).host);
  });

  it("carries the session on the cross-site callback and banks the new one", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: new Headers([
            ["location", `https://${STORE}/account?signedIn=google`],
            ["set-cookie", "laravel-session=signedin; Path=/; HttpOnly"],
          ]),
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await proxyToApi(
      request("api/v1/auth/google/callback?code=abc&state=xyz", {
        cookie: `${jarCookie({ "laravel-session": { v: "anon" } })}; ${nonce}`,
        site: "cross-site",
        mode: "navigate",
      }),
      ["auth", "google", "callback"],
    );

    // Laravel has to see the session that holds the Socialite state.
    expect(sentHeaders(fetchMock).get("cookie")).toBe("laravel-session=anon");

    expect(jarFrom(response)).toEqual({
      "laravel-session": { v: "signedin" },
    });
    // The shop's own absolute URL comes back relative (proxy.ts rewrites
    // same-host redirects), so it can never point at the API host.
    expect(response.headers.get("location")).toBe("/account?signedIn=google");
    expect(
      new URL(response.headers.get("location") ?? "", `https://${STORE}`).host,
    ).not.toBe(new URL(API_ORIGIN).host);
    expect(response.headers.getSetCookie()).toContain(
      "__Host-hawili_oauth=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax; Secure",
    );
  });

  it("refuses to carry the session on a cross-site callback without the marker", async () => {
    const fetchMock = vi.fn(
      async () => new Response(null, { status: 302, headers: new Headers() }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await proxyToApi(
      request("api/v1/auth/google/callback?code=abc", {
        cookie: jarCookie({ "laravel-session": { v: "anon" } }),
        site: "cross-site",
        mode: "navigate",
      }),
      ["auth", "google", "callback"],
    );

    expect(sentHeaders(fetchMock).get("cookie")).toBeNull();
  });

  it("does not extend the exception to other cross-site paths", async () => {
    const fetchMock = vi.fn(
      async () => new Response("{}", { status: 200, headers: new Headers() }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await proxyToApi(
      request("api/v1/auth/user", {
        cookie: `${jarCookie({ "laravel-session": { v: "anon" } })}; ${nonce}`,
        site: "cross-site",
        mode: "navigate",
      }),
      ["auth", "user"],
    );

    expect(sentHeaders(fetchMock).get("cookie")).toBeNull();
  });

  it("moves the signed-in session into the jar when this site started it", () => {
    const response = adopt(
      request("api/bff/adopt?next=%2Faccount%3Ftab%3Dorders", {
        cookie: `${jarCookie({ "laravel-session": { v: "anon" } })}; ${nonce}; laravel-session=google; XSRF-TOKEN=g`,
        site: "same-origin",
      }),
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(
      `https://${STORE}/account?tab=orders`,
    );
    expect(jarFrom(response)).toEqual({
      "laravel-session": { v: "google" },
      "XSRF-TOKEN": { v: "g" },
    });
    const cookies = response.headers.getSetCookie();
    expect(cookies).toContain(
      "__Host-hawili_oauth=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax; Secure",
    );
    expect(cookies).toContain(
      "laravel-session=; Max-Age=0; Path=/; Domain=zurie.co.tz",
    );
  });

  it("does nothing without the marker or from another site", () => {
    for (const init of [
      { cookie: "laravel-session=attacker", site: "same-origin" },
      { cookie: `${nonce}; laravel-session=attacker`, site: "cross-site" },
    ]) {
      const response = adopt(request("api/bff/adopt?next=/account", init));
      expect(response.status).toBe(303);
      expect(jarFrom(response)).toBeNull();
    }
  });

  it("never redirects off this site", () => {
    for (const next of [
      "/%09/evil.com",
      "//evil.com",
      "https://evil.com/x",
      "/\\evil.com",
    ]) {
      const response = adopt(
        request(`api/bff/adopt?next=${encodeURIComponent(next)}`, {
          site: "same-origin",
        }),
      );
      expect(new URL(response.headers.get("location") ?? "").host).toBe(STORE);
    }
  });
});
