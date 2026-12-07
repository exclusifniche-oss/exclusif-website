/**
 * Where this shop's API is. HawiliERP serves the storefront under /api/v1
 * (the same as the live Zuriè shop): server-side code calls it directly,
 * the browser goes through this site's own /api/v1 BFF (src/lib/server/bff).
 */
export const API_ORIGIN =
  process.env.NEXT_PUBLIC_API_ORIGIN ?? "https://api.hawili.co.tz";

const LIVE_API_BASE_URL = `${API_ORIGIN}/api/v1`;

export const API_BASE_URL =
  typeof window === "undefined" ? LIVE_API_BASE_URL : "/api/v1";

export const API_MODE = "laravel";

export const API_TIMEOUT_MS = 15_000;
