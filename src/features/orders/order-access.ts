import type { OrderAccess } from "@/services/orders/order.service";

/**
 * A guest's orders on this device (2026-12-27): the key from checkout — and
 * the email, if one was given — kept so the order's page opens again in
 * another tab, after a restart or from the WhatsApp link, without asking
 * for anything. The last 10 orders, for 60 days. Only this browser holds
 * them; the server checks the key every time.
 */
const STORAGE_KEY = "exclusif:order-access";
const KEEP = 10;
const KEEP_MS = 60 * 24 * 60 * 60 * 1000;

type Saved = Record<string, { key?: string; email?: string; savedAt: number }>;

/** The saved orders, oldest gone, at most KEEP. Pure: `now` is passed in. */
export const pruneOrderAccess = (saved: Saved, now: number): Saved =>
  Object.fromEntries(
    Object.entries(saved)
      .filter(([, entry]) => now - entry.savedAt < KEEP_MS)
      .sort(([, a], [, b]) => b.savedAt - a.savedAt)
      .slice(0, KEEP),
  );

const read = (): Saved => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    return parsed && typeof parsed === "object" ? (parsed as Saved) : {};
  } catch {
    return {};
  }
};

/** Keeps how this order is opened (its key, and the email if given). */
export const rememberOrderAccess = (orderNumber: string, access: OrderAccess): void => {
  const key = access.key?.trim();
  const email = access.email?.trim();
  if (!key && !email) return;
  try {
    const saved = read();
    const before = saved[orderNumber] ?? { savedAt: 0 };
    saved[orderNumber] = { key: key || before.key, email: email || before.email, savedAt: Date.now() };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pruneOrderAccess(saved, Date.now())));
  } catch {
    // Private mode or storage full: the link still works on its own.
  }
};

/** How this device last opened the order, or nothing. */
export const recallOrderAccess = (orderNumber: string): OrderAccess => {
  const entry = pruneOrderAccess(read(), Date.now())[orderNumber];
  return entry ? { key: entry.key, email: entry.email } : {};
};

/**
 * The order's own page, with its key: what the shopper keeps in their
 * WhatsApp chat to come back to it (to pay, or to see where it stands).
 */
export const orderLink = (origin: string, orderNumber: string, key?: string | null): string => {
  const path = `${origin.replace(/\/+$/, "")}/order-confirmation/${encodeURIComponent(orderNumber)}`;
  return key ? `${path}?key=${encodeURIComponent(key)}` : path;
};
