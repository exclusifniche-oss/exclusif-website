import { ConsentManager } from "@/components/cookie-consent";
import { hasTracking, tracking } from "@/lib/env";

/**
 * Google Analytics 4 (NEXT_PUBLIC_GA4_ID) and the Meta Pixel
 * (NEXT_PUBLIC_META_PIXEL_ID): each loads only after the visitor accepts it.
 * With neither ID set there is no banner and no script at all.
 */
export const Analytics = () => (hasTracking ? <ConsentManager tracking={tracking} /> : null);
