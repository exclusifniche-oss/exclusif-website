import type { NextConfig } from "next";

// The HawiliERP API this shop reads (NEXT_PUBLIC_API_ORIGIN in .env.local or
// the host's env). Never hardcode a backend host anywhere else.
const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN ?? "https://api.hawili.co.tz";
const apiOriginUrl = new URL(API_ORIGIN);

// Analytics hosts are allowed only for the services this build is set up
// with (NEXT_PUBLIC_GA4_ID / NEXT_PUBLIC_META_PIXEL_ID), and even then they
// load only after the visitor accepts cookies (components/analytics.tsx).
const usesGa4 = Boolean((process.env.NEXT_PUBLIC_GA4_ID || process.env.NEXT_PUBLIC_GA_ID || "").trim());
const usesMetaPixel = Boolean((process.env.NEXT_PUBLIC_META_PIXEL_ID || "").trim());
const GA_SCRIPT = usesGa4 ? ["https://www.googletagmanager.com"] : [];
const GA_IMG = usesGa4 ? ["https://www.google-analytics.com", "https://*.google-analytics.com", "https://www.googletagmanager.com"] : [];
const GA_CONNECT = usesGa4
  ? ["https://www.google-analytics.com", "https://*.google-analytics.com", "https://*.analytics.google.com", "https://www.googletagmanager.com"]
  : [];
const META_SCRIPT = usesMetaPixel ? ["https://connect.facebook.net"] : [];
const META_IMG = usesMetaPixel ? ["https://www.facebook.com"] : [];
const META_CONNECT = usesMetaPixel ? ["https://www.facebook.com", "https://connect.facebook.net"] : [];
const hosts = (...lists: string[][]) => lists.flat().join(" ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Metadata (title, description, canonical…) goes in the <head> of the HTML
  // itself for every visitor, not streamed into the body later: crawlers and
  // link previews that do not run JavaScript, and Lighthouse, read it there.
  htmlLimitedBots: /.*/,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: process.cwd(),
  // Shared hosting caps processes and memory (see Zurie's notes): one build
  // worker, lower peak memory. Harmless on a bigger machine.
  experimental: {
    cpus: 1,
    workerThreads: false,
    webpackMemoryOptimizations: true,
  },
  images: {
    formats: ["image/webp"],
    minimumCacheTTL: 31 * 24 * 60 * 60,
    qualities: [75],
    // Product, house and hero images are uploaded to HawiliERP and served
    // from the API host; the optimiser fetches them server-side.
    remotePatterns: [
      {
        protocol: apiOriginUrl.protocol === "https:" ? "https" : "http",
        hostname: apiOriginUrl.hostname,
        port: apiOriginUrl.port || undefined,
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // Next's hydration payload and Emotion's style tags are inline.
              // 'unsafe-eval' is for `next dev` Fast Refresh only.
              `script-src 'self' 'unsafe-inline' ${process.env.NODE_ENV !== "production" ? "'unsafe-eval' " : ""}${hosts(GA_SCRIPT, META_SCRIPT)}`.trim(),
              "style-src 'self' 'unsafe-inline'",
              "font-src 'self' data:",
              `img-src 'self' data: blob: ${apiOriginUrl.origin} ${hosts(GA_IMG, META_IMG)}`.trim(),
              `connect-src 'self' ${apiOriginUrl.origin} ${hosts(GA_CONNECT, META_CONNECT)}`.trim(),
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self'",
              "object-src 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
