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
   * Delivery and gift details. HawiliERP's checkout does not store these yet
   * (backend item B3): until it does, Laravel drops them and the shop takes
   * the address on the confirmation call. Sent now so nothing here changes
   * when the backend starts keeping them.
   */
  deliveryZone?: string;
  deliveryAddress?: string;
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
};

export const orderService = {
  createOrder(payload: CreateOrderPayload): Promise<OrderResponse> {
    return withIdempotency("checkout", payload, (headers) =>
      apiClient
        .post<{ data: OrderResponse }>(API_ENDPOINTS.orders.create, payload, { headers })
        .then((response) => response.data),
    );
  },

  /** A guest's own order, when the email matches the one on it. */
  getConfirmation(orderNumber: string, email: string): Promise<OrderResponse> {
    return apiClient
      .get<{ data: OrderResponse }>(API_ENDPOINTS.orders.confirmation(orderNumber), {
        query: { email },
      })
      .then((response) => response.data);
  },
};
