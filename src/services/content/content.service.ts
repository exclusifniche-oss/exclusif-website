import { API_ENDPOINTS } from "@/services/api/endpoints";
import { apiClient } from "@/services/api/client";
import type {
  BrandSettings,
  CheckoutSettings,
  ContactSettings,
  HeroProduct,
  HomepageSettings,
  LegalSettings,
  PaymentMethod,
  PoliciesSettings,
  PublicSettings,
  RawCheckoutPaymentMethod,
  SiteSettingsBundle,
  TaxSettings,
} from "@/types/content";

/**
 * `GET storefront/settings`. A category the business never saved comes back
 * as `{}` (or with missing keys), so every getter fills its defaults here and
 * components can rely on strings being strings and arrays being arrays.
 */

const normalizeBrand = (data: Partial<BrandSettings> | null | undefined): BrandSettings => ({
  siteName: data?.siteName ?? "",
  tagline: data?.tagline ?? "",
  aboutText: data?.aboutText ?? "",
  logoUrl: data?.logoUrl ?? "",
  brandColor: data?.brandColor ?? "",
});

const normalizeContact = (data: Partial<ContactSettings> | null | undefined): ContactSettings => ({
  phones: Array.isArray(data?.phones) ? data.phones : [],
  emails: Array.isArray(data?.emails) ? data.emails : [],
  socialLinks: Array.isArray(data?.socialLinks) ? data.socialLinks : [],
});

/** Only a product with an id is a choice; anything else (an older backend, none chosen) is null. */
const normalizeHeroProduct = (data: unknown): HeroProduct | null => {
  if (!data || typeof data !== "object") return null;
  const raw = data as Partial<HeroProduct>;
  if (raw.id === null || raw.id === undefined || raw.id === "") return null;
  const category = raw.category && typeof raw.category === "object" ? raw.category : null;
  return {
    id: raw.id,
    name: String(raw.name ?? ""),
    slug: String(raw.slug ?? ""),
    category: category ? { id: category.id, name: String(category.name ?? ""), slug: String(category.slug ?? "") } : null,
  };
};

const normalizeHomepage = (
  data: Partial<HomepageSettings> | null | undefined,
): HomepageSettings => ({
  heroHeading: data?.heroHeading ?? "",
  heroSubheading: data?.heroSubheading ?? "",
  heroCtaText: data?.heroCtaText ?? "",
  heroCtaUrl: data?.heroCtaUrl ?? "",
  heroImageUrl: data?.heroImageUrl ?? "",
  heroProduct: normalizeHeroProduct(data?.heroProduct),
});

const normalizePolicies = (
  data: Partial<PoliciesSettings> | null | undefined,
): PoliciesSettings => ({
  deliveryPolicy: data?.deliveryPolicy ?? "",
  returnPolicy: data?.returnPolicy ?? "",
  privacyPolicy: data?.privacyPolicy ?? "",
});

export const normalizeTax = (data: Partial<TaxSettings> | null | undefined): TaxSettings => ({
  vatPercentage: Number.isFinite(Number(data?.vatPercentage)) ? Number(data?.vatPercentage) : 18,
  vatRegistered: typeof data?.vatRegistered === "boolean" ? data.vatRegistered : true,
  vrn: data?.vrn ?? "",
});

const trimmed = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/**
 * The ways to pay as the shop shows them: blanks (null) as "", a kind it does
 * not know as a bank (HawiliERP's own default), and an entry with no number
 * to pay to left out.
 */
export const normalizePaymentMethods = (data: RawCheckoutPaymentMethod[] | null | undefined): PaymentMethod[] =>
  (Array.isArray(data) ? data : [])
    .filter((method): method is RawCheckoutPaymentMethod => Boolean(method) && typeof method === "object")
    .map((method) => ({
      kind: method.kind === "mobile" ? ("mobile" as const) : ("bank" as const),
      provider: trimmed(method.provider),
      accountName: trimmed(method.accountName),
      accountNumber: trimmed(method.accountNumber),
      branch: trimmed(method.branch),
    }))
    .filter((method) => method.accountNumber !== "");

export const normalizeCheckout = (data: PublicSettings["checkout"] | null | undefined): CheckoutSettings => {
  // Off unless HawiliERP says on: off, the shop shows nothing about paying first.
  const payFirst = data?.payFirst === true;
  return {
    guestCheckout: data?.guestCheckout !== false,
    giftWrap: {
      // HawiliERP refuses an order asking for gift wrap while it is off, so off unless it says on.
      enabled: data?.giftWrap?.enabled === true,
      fee: Math.max(0, Number(data?.giftWrap?.fee) || 0),
    },
    payFirst,
    paymentMethods: payFirst ? normalizePaymentMethods(data?.paymentMethods) : [],
  };
};

export const normalizeLegal = (data: Partial<LegalSettings> | null | undefined): LegalSettings => ({
  businessName: (data?.businessName ?? "").trim(),
  tin: (data?.tin ?? "").trim(),
  address: (data?.address ?? "").trim(),
  countryCode: (data?.countryCode ?? "TZ").trim() || "TZ",
});

export type ResolvedSettings = {
  brand: BrandSettings;
  contact: ContactSettings;
  homepage: HomepageSettings;
  policies: PoliciesSettings;
  tax: TaxSettings;
  checkout: CheckoutSettings;
  legal: LegalSettings;
};

export const normalizeSettings = (data: PublicSettings | null | undefined): ResolvedSettings => ({
  brand: normalizeBrand(data?.brand),
  contact: normalizeContact(data?.contact),
  homepage: normalizeHomepage(data?.homepage),
  policies: normalizePolicies(data?.policies),
  tax: normalizeTax(data?.tax),
  checkout: normalizeCheckout(data?.checkout),
  legal: normalizeLegal(data?.legal),
});

// Short, so a change reaches the shop soon even when Hawili's ping
// (POST /api/revalidate) does not arrive.
const SETTINGS_CACHE_TTL_MS = 30 * 1000;
const SETTINGS_CACHE_MAX_ENTRIES = 200;
const settingsCache = new Map<string, { data: SiteSettingsBundle; expiresAt: number }>();

/**
 * Hawili said the settings changed (POST /api/revalidate): read them again
 * on the next page — but keep the last ones, so a read that fails (a 429)
 * still shows the shop's contacts and ways to pay, not nothing.
 */
export const resetSettingsCache = () => {
  for (const entry of settingsCache.values()) entry.expiresAt = 0;
};

const settingsCacheKey = async (): Promise<string> => {
  if (typeof window !== "undefined") return window.location.host;
  try {
    const { headers } = await import("next/headers");
    const incoming = await headers();
    return incoming.get("x-forwarded-host") ?? incoming.get("host") ?? "static";
  } catch {
    return "static";
  }
};

export const contentService = {
  async getPublicSettings(): Promise<ResolvedSettings> {
    const response = await apiClient.get<{ data: PublicSettings }>(
      API_ENDPOINTS.settings.public,
    );
    return normalizeSettings(response?.data);
  },

  /** Settings for this host, cached 30 seconds; `{}` pieces when the API is down. */
  async getSettingsBundle(): Promise<ResolvedSettings> {
    const key = await settingsCacheKey();
    const now = Date.now();
    const cached = settingsCache.get(key);
    if (cached && cached.expiresAt > now) return normalizeSettings(cached.data);
    try {
      const data = await this.getPublicSettings();
      settingsCache.delete(key);
      while (settingsCache.size >= SETTINGS_CACHE_MAX_ENTRIES) {
        const oldest = settingsCache.keys().next().value;
        if (oldest === undefined) break;
        settingsCache.delete(oldest);
      }
      settingsCache.set(key, { data, expiresAt: now + SETTINGS_CACHE_TTL_MS });
      return data;
    } catch {
      return normalizeSettings(cached?.data ?? {});
    }
  },
};
