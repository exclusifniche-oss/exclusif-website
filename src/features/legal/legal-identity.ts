import type { LegalSettings } from "@/types/content";

/**
 * The version of the terms a customer accepts — the date they last changed.
 * Sign-up and checkout send it, so the shop can say which words applied.
 * Change both lines together whenever the terms or privacy policy change.
 */
export const TERMS_VERSION = "2026-11-09";
export const TERMS_LAST_UPDATED = "9 November 2026";

/**
 * "Zurie Ltd (TIN 123-456-789), at Plot 4, Dar es Salaam" — whatever of its
 * identity the business filled in under Settings → Business profile.
 */
export const operatorOf = (
  siteName: string,
  legal?: Partial<LegalSettings>,
) => {
  const name = legal?.businessName?.trim() || siteName;
  const tin = legal?.tin?.trim();
  const address = legal?.address?.trim();
  return `${name}${tin ? ` (TIN ${tin})` : ""}${address ? `, at ${address}` : ""}`;
};

const isTanzania = (legal?: Partial<LegalSettings>) =>
  (legal?.countryCode?.trim() || "TZ").toUpperCase() === "TZ";

/** The law these terms answer to: the country the business is registered in. */
export const governingLawOf = (legal?: Partial<LegalSettings>) =>
  isTanzania(legal)
    ? "the laws of the United Republic of Tanzania, and any dispute is settled by its courts"
    : "the laws of the country where the business is registered, and any dispute is settled by its courts";

/** How long order records stay: what tax law asks of sales records. */
export const retentionOf = (legal?: Partial<LegalSettings>) =>
  isTanzania(legal)
    ? "five years, as Tanzanian tax law requires of sales records"
    : "as long as tax law requires of sales records";
