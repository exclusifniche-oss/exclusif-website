/**
 * The cookie choices, as plain rules (tested): which kinds of cookie this
 * shop asks about, what "Accept all" and "Reject all" mean, when to ask
 * again, and which cookies go when a yes becomes a no.
 */

export type Tracking = { ga4Id: string | null; metaPixelId: string | null };

/** "analytics" = Google Analytics 4; "marketing" = the Meta Pixel. */
export type Category = "analytics" | "marketing";

export type Choice = Record<Category, boolean>;

export type Consent = Choice & {
  /** The categories the visitor was asked about; a new one means asking again. */
  asked: Category[];
  decidedAt: string;
};

/** The kinds of cookie this build could set: only those with an ID. */
export const categoriesFor = (tracking: Tracking): Category[] => [
  ...(tracking.ga4Id ? (["analytics"] as const) : []),
  ...(tracking.metaPixelId ? (["marketing"] as const) : []),
];

export const acceptAll = (tracking: Tracking): Choice => ({
  analytics: Boolean(tracking.ga4Id),
  marketing: Boolean(tracking.metaPixelId),
});

export const rejectAll = (): Choice => ({ analytics: false, marketing: false });

export const decision = (choice: Choice, tracking: Tracking, now = new Date()): Consent => {
  const asked = categoriesFor(tracking);
  return {
    analytics: choice.analytics && asked.includes("analytics"),
    marketing: choice.marketing && asked.includes("marketing"),
    asked,
    decidedAt: now.toISOString(),
  };
};

/** Ask when nothing was decided, or when a kind of cookie was added since. */
export const shouldAsk = (consent: Consent | null, tracking: Tracking): boolean => {
  const categories = categoriesFor(tracking);
  if (!categories.length) return false;
  if (!consent) return true;
  return categories.some((category) => !consent.asked?.includes(category));
};

/** What may load now: a yes, for a service this build has. */
export const allowed = (consent: Consent | null, tracking: Tracking): Choice => ({
  analytics: Boolean(tracking.ga4Id && consent?.analytics),
  marketing: Boolean(tracking.metaPixelId && consent?.marketing),
});

/** A yes turned into a no: the page reloads so nothing already loaded keeps running. */
export const withdrawn = (before: Consent | null, after: Choice): Category[] =>
  (["analytics", "marketing"] as const).filter((category) => Boolean(before?.[category]) && !after[category]);

const COOKIES: Record<Category, RegExp> = {
  analytics: /^(_ga|_ga_.+|_gid|_gat.*)$/,
  marketing: /^(_fbp|_fbc)$/,
};

/** The names, from document.cookie, of the cookies a withdrawn category left behind. */
export const cookiesToClear = (cookieHeader: string, categories: Category[]): string[] =>
  cookieHeader
    .split(";")
    .map((part) => part.split("=")[0]?.trim() ?? "")
    .filter((name) => name && categories.some((category) => COOKIES[category].test(name)));

/** The host and each parent domain a script may have set its cookies on. */
export const cookieDomains = (hostname: string): string[] => {
  const labels = hostname.split(".");
  const domains = [hostname];
  for (let i = 1; i < labels.length - 1; i += 1) domains.push(`.${labels.slice(i).join(".")}`);
  return [...new Set([...domains, `.${hostname}`])];
};
