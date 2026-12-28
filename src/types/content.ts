export type SettingsPhoneEntry = {
  label: string;
  value: string;
};

export type SettingsEmailEntry = {
  label: string;
  value: string;
};

export type SettingsSocialLink = {
  platform: string;
  url: string;
};

export type BrandSettings = {
  siteName: string;
  tagline: string;
  aboutText: string;
  logoUrl?: string;
  /** The business's colour on its documents, as #RRGGBB; "" when none is chosen. */
  brandColor?: string;
};

export type ContactSettings = {
  phones: SettingsPhoneEntry[];
  emails: SettingsEmailEntry[];
  socialLinks: SettingsSocialLink[];
};

/** HawiliERP → Settings → Homepage → Product in the picture, sent while it is published. */
export type HeroProduct = {
  id: number | string;
  name: string;
  slug: string;
  category: { id: number | string; name: string; slug: string } | null;
};

export type HomepageSettings = {
  heroHeading: string;
  heroSubheading: string;
  heroCtaText: string;
  heroCtaUrl: string;
  heroImageUrl?: string;
  /** The perfume the hero picture shows; null when none is chosen (or it is not published). */
  heroProduct?: HeroProduct | null;
};

export type PoliciesSettings = {
  deliveryPolicy: string;
  returnPolicy: string;
  privacyPolicy: string;
};

/** HawiliERP → Settings → Checkout. The shop offers gift wrap only while it is on there. */
export type CheckoutSettings = {
  guestCheckout: boolean;
  giftWrap: { enabled: boolean; fee: number };
  /**
   * "Shoppers pay first and send proof" (off by default): the shop then shows
   * the ways to pay, asks a guest for an email, and lets the shopper send the
   * payment reference or a photo of the receipt after ordering.
   */
  payFirst: boolean;
  /** The business's ways to pay (Settings → Documents); always [] while payFirst is off. */
  paymentMethods: PaymentMethod[];
};

/** One way to pay as GET storefront/settings → checkout sends it (blanks as null). */
export type RawCheckoutPaymentMethod = {
  kind?: string | null;
  provider?: string | null;
  accountName?: string | null;
  accountNumber?: string | null;
  branch?: string | null;
};

export type TaxSettings = {
  vatPercentage: number;
  vatRegistered: boolean;
  /** TRA VAT Registration Number as printed (40-012345-A); "" when none. */
  vrn?: string;
};

/**
 * Who the business is and how to reach it, as its documents print it. Only
 * in the business's own settings (GET /settings), never the shop's.
 */
export type ProfileSettings = {
  /** TRA Taxpayer Identification Number as printed (123-456-789). */
  tin: string;
  phone: string;
  email: string;
  address: string;
  website: string;
  countryCode: string;
};

export type PaymentMethodKind = "bank" | "mobile";

/** One way to pay the business: a bank account or a mobile-money number. */
export type PaymentMethod = {
  kind: PaymentMethodKind;
  /** The bank or mobile-money network, e.g. "CRDB Bank", "M-Pesa". */
  provider: string;
  accountName: string;
  /** Account number, phone number or Lipa Namba. */
  accountNumber: string;
  /** Banks only. */
  branch: string;
};

/** What documents print at the foot: how to pay, and a closing note. */
export type DocumentSettings = {
  paymentMethods: PaymentMethod[];
  footerNote: string;
};

/**
 * Who runs the shop, for its terms and privacy policy: the name, TIN and
 * address its invoices already print (GET storefront/settings → legal).
 */
export type LegalSettings = {
  businessName: string;
  tin: string;
  address: string;
  countryCode: string;
};

export type PublicSettings = {
  brand?: Partial<BrandSettings>;
  contact?: Partial<ContactSettings>;
  homepage?: Partial<HomepageSettings>;
  policies?: Partial<PoliciesSettings>;
  tax?: Partial<TaxSettings>;
  checkout?: Partial<{
    guestCheckout: boolean;
    giftWrap: Partial<CheckoutSettings["giftWrap"]>;
    payFirst: boolean;
    paymentMethods: RawCheckoutPaymentMethod[] | null;
  }>;
  legal?: Partial<LegalSettings>;
  /** The business's own settings only — the shop's public API has neither. */
  profile?: Partial<ProfileSettings>;
  documents?: Partial<DocumentSettings>;
};

export type SiteSettingsBundle = PublicSettings;

export type Testimonial = {
  id: string;
  name: string;
  quote: string;
  location: string;
};
