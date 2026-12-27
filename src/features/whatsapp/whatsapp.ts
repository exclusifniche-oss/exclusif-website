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

/**
 * The languages a shop's WhatsApp words come in. The site's own language
 * picks one (constants/whatsapp.ts → WHATSAPP_LANGUAGE): English while the
 * website is English (retest 2026-12-08), Swahili ready for when the site
 * offers it as a choice.
 */
export type WhatsAppLanguage = "en" | "sw";

type ProductWords = {
  shopName: string;
  productName: string;
  variant?: string | null;
  price: string;
  quantity: number;
  url: string;
};
type OrderWords = {
  shopName: string;
  orderNumber: string;
  items: Array<{ name: string; quantity: number; variant?: string | null }>;
  total: string;
  /**
   * The order's own page with its key (2026-12-27): kept in the shopper's
   * chat, it opens the order again — to pay, or to see where it stands —
   * with no email or account.
   */
  url?: string | null;
};

/**
 * A payment the shopper sent the shop on its website (pay first,
 * 2026-12-24), told again on WhatsApp so the business sees it at once,
 * even when nobody has Hawili open. wa.me carries words only: the shopper
 * attaches the receipt's photo in the chat.
 */
type ReceiptWords = {
  shopName: string;
  orderNumber: string;
  amount: string;
  method?: string | null;
  reference?: string | null;
};

const orderLines = (items: OrderWords["items"]) =>
  items
    .map(
      (item) =>
        `${item.name}${item.variant ? ` (${item.variant})` : ""} ×${item.quantity}`,
    )
    .join(", ");

/** Every word the WhatsApp feature shows or prefills, per language. */
export const WHATSAPP_WORDS = {
  en: {
    productButton: "Ask about this fragrance",
    floatGeneral: "Chat with us on WhatsApp",
    floatProduct: "Ask about this piece on WhatsApp",
    confirmOrder: "Confirm your order on WhatsApp",
    general: (shopName: string, topic: string) =>
      `Hello ${shopName}, I'd like to ask about ${topic}.`,
    product: ({ shopName, productName, variant, price, quantity, url }: ProductWords) => {
      const details = [variant, quantity > 1 ? `quantity ${quantity}` : null, price]
        .filter(Boolean)
        .join(", ");
      return `Hello ${shopName}, I'm interested in the ${productName} (${details}): ${url}. Is it available?`;
    },
    order: ({ shopName, orderNumber, items, total, url }: OrderWords) => {
      const lines = orderLines(items);
      return `Hello ${shopName}, I've just placed order ${orderNumber}${lines ? ` (${lines})` : ""}, total ${total}. Could you confirm it?${url ? ` My order: ${url}` : ""}`;
    },
    sendReceipt: "Send your receipt on WhatsApp",
    receiptHint: "Attach the photo of your receipt in the chat, so we can check it sooner.",
    receipt: ({ shopName, orderNumber, amount, method, reference }: ReceiptWords) =>
      `Hello ${shopName}, I've paid ${amount} for order ${orderNumber}${method ? ` by ${method}` : ""}${reference ? ` (reference ${reference})` : ""}. I've sent the details on your website — here is the receipt.`,
  },
  sw: {
    productButton: "Uliza kuhusu manukato haya",
    floatGeneral: "Ongea nasi kwa WhatsApp",
    floatProduct: "Uliza kuhusu bidhaa hii kwa WhatsApp",
    confirmOrder: "Thibitisha oda kwa WhatsApp",
    general: (shopName: string, topic: string) =>
      `Habari ${shopName}, nina swali kuhusu ${topic}.`,
    product: ({ shopName, productName, variant, price, quantity, url }: ProductWords) =>
      `Habari ${shopName}, ninapenda ${productName}${variant ? ` (${variant})` : ""} — ${price}. Idadi: ${Math.max(1, quantity)}. ${url}`,
    order: ({ shopName, orderNumber, items, total, url }: OrderWords) => {
      const lines = orderLines(items);
      return `Habari ${shopName}, nimeweka oda ${orderNumber}${lines ? ` — ${lines}` : ""} — jumla ${total}.${url ? ` Oda yangu: ${url}` : ""}`;
    },
    sendReceipt: "Tuma risiti kwa WhatsApp",
    receiptHint: "Ambatisha picha ya risiti kwenye chat ili tuikague mapema.",
    receipt: ({ shopName, orderNumber, amount, method, reference }: ReceiptWords) =>
      `Habari ${shopName}, nimelipa ${amount} kwa oda ${orderNumber}${method ? ` kupitia ${method}` : ""}${reference ? ` (kumbukumbu ${reference})` : ""}. Nimetuma taarifa kwenye website — hii hapa risiti.`,
  },
} as const;

/** "Hello Zuriè, I'm interested in the Saddle Bag (TSh 85,000): https://…. Is it available?" */
export const productMessage = (words: ProductWords, lang: WhatsAppLanguage = "en"): string =>
  WHATSAPP_WORDS[lang].product(words);

/** "Hello Zuriè, I'd like to ask about your handbags." */
export const generalMessage = (
  shopName: string,
  topic: string,
  lang: WhatsAppLanguage = "en",
): string => WHATSAPP_WORDS[lang].general(shopName, topic);

/** "Hello Zuriè, I've just placed order ORD-000123 (Saddle Bag ×2), total TSh 190,000. Could you confirm it?" */
export const orderMessage = (words: OrderWords, lang: WhatsAppLanguage = "en"): string =>
  WHATSAPP_WORDS[lang].order(words);

/** "Hello Zuriè, I've paid TSh 190,000 for order ORD-000123 by M-Pesa (reference QK7…). I've sent the details on your website — here is the receipt." */
export const receiptMessage = (words: ReceiptWords, lang: WhatsAppLanguage = "en"): string =>
  WHATSAPP_WORDS[lang].receipt({
    ...words,
    method: words.method?.trim() || null,
    reference: words.reference?.trim() || null,
  });

/** What a click tells Hawili (POST storefront/enquiries/whatsapp). */
export type WhatsAppClick = {
  productId?: number | null;
  variantLabel?: string | null;
  quantity?: number | null;
  orderNumber?: string | null;
  pageUrl?: string | null;
  message?: string | null;
};

/**
 * The same click twice within this many ms is recorded once. The words are
 * part of "the same": confirming an order and then sending its receipt
 * from one page are two chats, and both are recorded.
 */
export const CLICK_DEDUPE_MS = 30_000;

export const clickKey = (click: WhatsAppClick): string =>
  [
    click.productId ?? "",
    click.variantLabel ?? "",
    click.orderNumber ?? "",
    click.pageUrl ?? "",
    click.message ?? "",
  ].join("|");

/**
 * A price as checkout charges it, always in shillings — never the currency
 * the shopper browses in: "TSh 85,000".
 */
export const formatTzs = (amount: number): string =>
  `TSh ${Math.round(amount).toLocaleString("en-US")}`;
