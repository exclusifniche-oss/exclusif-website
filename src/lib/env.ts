import { z } from "zod";

const httpsUrl = z
  .string()
  .url()
  .refine((value) => value.startsWith("https://"), "URL must use https://");

const apiOriginUrl = z.string().url();

// These two end up inside inline scripts: a value that is not shaped like the
// real thing fails the build here instead of going live. Empty = not used.
const ga4Id = z
  .string()
  .trim()
  .regex(/^(G-[A-Z0-9]{4,20})?$/i, "NEXT_PUBLIC_GA4_ID must look like G-XXXXXXXXXX (or be empty)");
const metaPixelId = z
  .string()
  .trim()
  .regex(/^([0-9]{6,20})?$/, "NEXT_PUBLIC_META_PIXEL_ID must be the Pixel's number (or be empty)");

const envSchema = z.object({
  NEXT_PUBLIC_SITE_URL: httpsUrl.optional(),
  NEXT_PUBLIC_API_ORIGIN: apiOriginUrl.optional(),
  NEXT_PUBLIC_API_MODE: z.enum(["mock", "laravel"]).optional(),
  NEXT_PUBLIC_APP_URL: httpsUrl.optional(),
  NEXT_PUBLIC_WHATSAPP_NUMBER: z.string().optional(),
  /** Google Analytics 4 measurement ID. */
  NEXT_PUBLIC_GA4_ID: ga4Id.optional(),
  /** The older name for the same ID, still honoured. */
  NEXT_PUBLIC_GA_ID: ga4Id.optional(),
  NEXT_PUBLIC_META_PIXEL_ID: metaPixelId.optional(),
});

export const env = envSchema.parse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_API_ORIGIN: process.env.NEXT_PUBLIC_API_ORIGIN,
  NEXT_PUBLIC_API_MODE: process.env.NEXT_PUBLIC_API_MODE,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_WHATSAPP_NUMBER: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
  NEXT_PUBLIC_GA4_ID: process.env.NEXT_PUBLIC_GA4_ID,
  NEXT_PUBLIC_GA_ID: process.env.NEXT_PUBLIC_GA_ID,
  NEXT_PUBLIC_META_PIXEL_ID: process.env.NEXT_PUBLIC_META_PIXEL_ID,
});

/**
 * The measuring services this build is set up with. Neither loads until the
 * visitor accepts it in the cookie banner; with neither, there is no banner.
 */
export const tracking = {
  ga4Id: env.NEXT_PUBLIC_GA4_ID || env.NEXT_PUBLIC_GA_ID || null,
  metaPixelId: env.NEXT_PUBLIC_META_PIXEL_ID || null,
};
export const hasTracking = Boolean(tracking.ga4Id || tracking.metaPixelId);
