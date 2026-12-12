import type { OrderResponse } from "@/services/orders/order.service";

/**
 * The order just placed, kept in this tab (sessionStorage) so the thank-you
 * page can show it without asking for the email again, with the delivery
 * area as the shopper chose it and its cost as shown (never added: see
 * constants/delivery).
 */
export type LastOrder = {
  order: OrderResponse;
  delivery: {
    zoneLabel: string | null;
    /** Only orders placed before delivery costs left the total have one. */
    fee: number;
    /** "To be confirmed", or the cost as the checkout showed it. */
    costText?: string | null;
    address: string;
    giftWrap: boolean;
    giftMessage: string;
  };
  lines: Array<{ productId: string; name: string; houseName: string | null; sizeLabel: string; imageUrl: string | null; quantity: number; unitPrice: number }>;
};

const KEY = "exclusif:last-order";

export const saveLastOrder = (value: LastOrder) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {}
};

export const readLastOrder = (orderNumber: string): LastOrder | null => {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastOrder;
    return parsed.order?.orderNumber === orderNumber ? parsed : null;
  } catch {
    return null;
  }
};
