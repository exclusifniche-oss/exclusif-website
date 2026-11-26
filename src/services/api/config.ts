export const API_ORIGIN =
  process.env.NEXT_PUBLIC_API_ORIGIN ?? "https://api.zurie.co.tz";

const LIVE_API_BASE_URL = `${API_ORIGIN}/api`;

export const API_BASE_URL =
  typeof window === "undefined" ? LIVE_API_BASE_URL : "/api";

export const API_MODE = "laravel";

export const API_TIMEOUT_MS = 15_000;
