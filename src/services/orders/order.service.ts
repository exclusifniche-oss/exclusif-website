import { withIdempotency } from "@/services/api/idempotency";
import { API_ENDPOINTS } from "@/services/api/endpoints";
import { apiClient } from "@/services/api/client";

export type OrderItem = {
  /** The Hawili product id of the chosen bottle size. */
  productId: number;
  quantity: number;
  /** Shown on the order line in HawiliERP, e.g. "50 ml". */
  variantLabel?: string | null;
};

export type CreateOrderPayload = {
  customerName: string;
  customerPhone: string;
  whatsappNumber?: string;
  customerEmail?: string | null;
  items: OrderItem[];
  couponCode?: string;
  /** The buyer was shown the shop's terms at checkout, at this version. */
  acceptTerms?: boolean;
  termsVersion?: string;
  /**
   * Delivery and gift details, kept on the order in HawiliERP (its order
   * screen shows them). deliveryNotes carries the area the shopper picked;
   * deliveryZoneId is for HawiliERP's own Delivery zones, which this shop
   * does not use yet. Gift wrap is refused unless switched on there.
   */
  deliveryZoneId?: number;
  deliveryAddress?: string;
  deliveryNotes?: string;
  giftWrap?: boolean;
  giftMessage?: string;
};

export type OrderStatus =
  | "new"
  | "confirmed"
  | "processing"
  | "ready_for_delivery"
  | "delivered"
  | "cancelled"
  | "refunded";

export type OrderResponse = {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  whatsappNumber: string | null;
  customerEmail: string | null;
  totalAmount: number;
  discountAmount: number;
  vatAmount: number;
  items: Array<{
    id: number;
    productId: number;
    productName: string;
    variantLabel?: string | null;
    quantity: number;
    unitSellingPrice: number;
    lineTotal: number;
  }>;
  createdAt: string;
  /**
   * The order's own key (2026-12-27): sent once, with the checkout's
   * answer, and only then. With it the order's page opens — and its
   * payment is sent — without an email. Absent from an older server.
   */
  accessKey?: string | null;
};

/** How a guest shows an order is theirs: its key from checkout, or the email it was placed with. */
export type OrderAccess = { key?: string | null; email?: string | null };

/** The key wins: it needs nothing typed. Blanks are left out. */
export const accessQuery = (access: OrderAccess = {}): { key?: string; email?: string } => {
  const key = access.key?.trim();
  if (key) return { key };
  const email = access.email?.trim();
  return email ? { email } : {};
};

export const orderService = {
  createOrder(payload: CreateOrderPayload): Promise<OrderResponse> {
    return withIdempotency("checkout", payload, (headers) =>
      apiClient
        .post<{ data: OrderResponse }>(API_ENDPOINTS.orders.create, payload, { headers })
        .then((response) => response.data),
    );
  },

  /** A guest's own order, by its key or the email on it. */
  getConfirmation(orderNumber: string, access: OrderAccess): Promise<OrderResponse> {
    return apiClient
      .get<{ data: OrderResponse }>(API_ENDPOINTS.orders.confirmation(orderNumber), {
        query: accessQuery(access),
      })
      .then((response) => response.data);
  },
};
