import { API_ENDPOINTS } from "@/services/api/endpoints";
import { apiClient, ApiError } from "@/services/api/client";
import type { OrderResponse } from "@/services/orders/order.service";
import { TERMS_VERSION } from "@/constants/site";

/**
 * A shopper's own account at this shop: signing in and out, their details,
 * their orders. Shapes follow HawiliERP's CustomerAuthResource,
 * CustomerResource and OrderResource.
 */

export type Shopper = {
  id: number;
  name: string;
  email: string;
  /** Whether the shop already knows them as a customer (name, phone). */
  hasProfile: boolean;
};

export type ShopperProfile = {
  id: number;
  name: string;
  phone: string;
  whatsappNumber: string | null;
  email: string | null;
};

export type ShopperOrders = {
  orders: OrderResponse[];
  page: number;
  pageSize: number;
  count: number;
};

type SessionData = { user: { id: number | string; name: string | null; email: string; hasProfile?: boolean } };

const toShopper = (data: SessionData): Shopper => ({
  id: Number(data.user.id),
  name: data.user.name ?? "",
  email: data.user.email,
  hasProfile: Boolean(data.user.hasProfile),
});

const text = (value: unknown): string => (typeof value === "string" ? value : value == null ? "" : String(value));

const toProfile = (raw: Record<string, unknown>): ShopperProfile => ({
  id: Number(raw.id),
  name: text(raw.name),
  phone: text(raw.phone),
  whatsappNumber: typeof raw.whatsappNumber === "string" && raw.whatsappNumber ? raw.whatsappNumber : null,
  email: typeof raw.email === "string" && raw.email ? raw.email : null,
});

const toOrder = (raw: OrderResponse): OrderResponse => ({
  ...raw,
  items: Array.isArray(raw.items) ? raw.items : [],
  totalAmount: Number(raw.totalAmount) || 0,
  discountAmount: Number(raw.discountAmount) || 0,
  vatAmount: Number(raw.vatAmount) || 0,
});

export const accountService = {
  /** Who is signed in here, or null. Never throws: a stranger is not an error. */
  async current(): Promise<Shopper | null> {
    try {
      const response = await apiClient.get<{ data: SessionData }>(API_ENDPOINTS.customerAuth.currentUser);
      return toShopper(response.data);
    } catch {
      return null;
    }
  },

  async signIn(email: string, password: string): Promise<Shopper> {
    const response = await apiClient.post<{ data: SessionData }>(API_ENDPOINTS.customerAuth.login, {
      email: email.trim(),
      password,
    });
    return toShopper(response.data);
  },

  async signUp(payload: { name: string; email: string; phone: string; password: string }): Promise<Shopper> {
    const response = await apiClient.post<{ data: SessionData }>(API_ENDPOINTS.customerAuth.register, {
      name: payload.name.trim(),
      email: payload.email.trim(),
      phone: payload.phone.trim(),
      password: payload.password,
      password_confirmation: payload.password,
      acceptTerms: true,
      termsVersion: TERMS_VERSION,
    });
    return toShopper(response.data);
  },

  async signOut(): Promise<void> {
    await apiClient.post(API_ENDPOINTS.customerAuth.logout);
  },

  /** Always answers the same, whether or not the email has an account here. */
  async forgotPassword(email: string): Promise<void> {
    await apiClient.post(API_ENDPOINTS.customerAuth.forgotPassword, { email: email.trim() });
  },

  async resetPassword(payload: { token: string; email: string; password: string }): Promise<void> {
    await apiClient.post(API_ENDPOINTS.customerAuth.resetPassword, {
      token: payload.token,
      email: payload.email.trim(),
      password: payload.password,
      password_confirmation: payload.password,
    });
  },

  async changePassword(currentPassword: string, password: string): Promise<void> {
    await apiClient.patch(API_ENDPOINTS.customerAuth.changePassword, {
      currentPassword,
      password,
      password_confirmation: password,
    });
  },

  async profile(): Promise<ShopperProfile | null> {
    const response = await apiClient.get<{ data: Record<string, unknown> | null }>(API_ENDPOINTS.account.profile);
    return response.data ? toProfile(response.data) : null;
  },

  async updateProfile(payload: { name: string; phone: string; whatsappNumber?: string }): Promise<ShopperProfile> {
    const response = await apiClient.patch<{ data: Record<string, unknown> }>(API_ENDPOINTS.account.profile, {
      name: payload.name.trim(),
      phone: payload.phone.trim(),
      whatsappNumber: payload.whatsappNumber?.trim() || null,
    });
    return toProfile(response.data);
  },

  /** Gone for good — typing the account's own email confirms it. */
  async deleteAccount(email: string): Promise<void> {
    await apiClient.delete(API_ENDPOINTS.account.self, { body: JSON.stringify({ email: email.trim() }) });
  },

  async orders(page: number, pageSize = 10): Promise<ShopperOrders> {
    const response = await apiClient.get<{
      data?: OrderResponse[];
      meta?: { count?: number; page?: number; pageSize?: number };
    }>(API_ENDPOINTS.account.orders, { query: { page, pageSize } });
    return {
      orders: (response.data ?? []).map(toOrder),
      page: Number(response.meta?.page) || page,
      pageSize: Number(response.meta?.pageSize) || pageSize,
      count: Number(response.meta?.count) || 0,
    };
  },

  async order(orderNumber: string): Promise<OrderResponse | null> {
    try {
      const response = await apiClient.get<{ data: OrderResponse }>(API_ENDPOINTS.account.order(orderNumber));
      return toOrder(response.data);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  },
};
