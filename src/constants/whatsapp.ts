import { SITE } from "@/constants/site";
import type { WhatsAppLanguage } from "@/features/whatsapp/whatsapp";

/**
 * This shop's own words for its WhatsApp messages (the rest of the feature
 * is shared with the Zurie storefront). The language follows the site's
 * own (SITE.locale, English today); add a language switch and pass its
 * choice instead.
 */
export const WHATSAPP_LANGUAGE: WhatsAppLanguage = SITE.locale.startsWith("sw") ? "sw" : "en";

/** What a general question is about, per language. */
export const WHATSAPP_GENERAL_TOPIC: Record<WhatsAppLanguage, string> = {
  en: "your fragrances",
  sw: "manukato yenu",
};

/** Pages where the floating button would get in the way (checkout). */
export const WHATSAPP_FLOAT_HIDDEN_ON = ["/cart"];
