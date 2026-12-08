/**
 * WhatsApp ordering and enquiries (Zurie retest 2026-12-08) — the pure part,
 * shared as-is with the Exclusif storefront: the number comes from the
 * shop's Hawili contact settings, the words are prefilled, and checkout
 * stays the way an order is made.
 */

export type ContactPhone = { label?: string | null; value?: string | null };

/**
 * The shop's WhatsApp number: the contact phone LABELLED WhatsApp — never
 * just the first phone, so a shop that set none shows no WhatsApp button.
 */
export const pickWhatsAppPhone = (phones: ContactPhone[]): string =>
  phones.find((phone) => (phone.label ?? "").toLowerCase().includes("whatsapp"))
    ?.value ?? "";

/**
 * International digits for wa.me: "0718 123 456" → "255718123456",
 * "+255 718…" → "255718…", "718123456" → "255718123456". Null when it
 * cannot be a phone number.
 */
export const toWhatsAppNumber = (
  raw: string | null | undefined,
  countryCode = "255",
): string | null => {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = countryCode + digits.slice(1);
  else if (digits.length === 9) digits = countryCode + digits;
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
};

export const whatsappUrl = (number: string, text: string): string =>
  `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

/** "Habari Zurie, ninapenda Saddle Bag (Brown) — TSh 85,000. Idadi: 2. https://…" */
export const productMessage = ({
  shopName,
  productName,
  variant,
  price,
  quantity,
  url,
}: {
  shopName: string;
  productName: string;
  variant?: string | null;
  price: string;
  quantity: number;
  url: string;
}): string =>
  `Habari ${shopName}, ninapenda ${productName}${variant ? ` (${variant})` : ""} — ${price}. Idadi: ${Math.max(1, quantity)}. ${url}`.trim();

/** "Habari Zurie, nina swali kuhusu mikoba yenu." */
export const generalMessage = (shopName: string, topic: string): string =>
  `Habari ${shopName}, nina swali kuhusu ${topic}.`;

/** "Habari, nimeweka oda ORD-000123 — Saddle Bag ×2, Tote ×1 — jumla TSh 190,000." */
export const orderMessage = ({
  orderNumber,
  items,
  total,
}: {
  orderNumber: string;
  items: Array<{ name: string; quantity: number; variant?: string | null }>;
  total: string;
}): string => {
  const lines = items
    .map(
      (item) =>
        `${item.name}${item.variant ? ` (${item.variant})` : ""} ×${item.quantity}`,
    )
    .join(", ");
  return `Habari, nimeweka oda ${orderNumber}${lines ? ` — ${lines}` : ""} — jumla ${total}.`;
};

/** What a click tells Hawili (POST storefront/enquiries/whatsapp). */
export type WhatsAppClick = {
  productId?: number | null;
  variantLabel?: string | null;
  quantity?: number | null;
  orderNumber?: string | null;
  pageUrl?: string | null;
  message?: string | null;
};

/** The same click twice within this many ms is recorded once. */
export const CLICK_DEDUPE_MS = 30_000;

export const clickKey = (click: WhatsAppClick): string =>
  [
    click.productId ?? "",
    click.variantLabel ?? "",
    click.orderNumber ?? "",
    click.pageUrl ?? "",
  ].join("|");

/**
 * A price as checkout charges it, always in shillings — never the currency
 * the shopper browses in: "TSh 85,000".
 */
export const formatTzs = (amount: number): string =>
  `TSh ${Math.round(amount).toLocaleString("en-US")}`;
