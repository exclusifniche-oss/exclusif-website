/**
 * Fallbacks for when Settings (HawiliERP → Settings → Brand/Homepage) are
 * empty or the API cannot be reached. Saved settings always win.
 */
export const SITE = {
  displayName: "Exclusif",
  description:
    "Authentic niche and designer fragrances from a Dar es Salaam boutique, every bottle sealed and genuine, delivered across Tanzania.",
  tagline: "A quiet house for rare fragrance, in Dar es Salaam.",
  city: "Dar es Salaam, Tanzania",
  // The live address: exclusifniche.co.tz (www. redirects to it).
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.NODE_ENV === "production"
      ? "https://exclusifniche.co.tz"
      : "http://localhost:3000"),
  locale: "en_TZ",
  ogImage: "/images/editorial/hero.webp",
  heroImage: "/images/editorial/hero.webp",
} as const;

/** Sent with every order: the terms the buyer accepted (features/legal/legal-identity.ts). */
export { TERMS_VERSION } from "@/features/legal/legal-identity";
