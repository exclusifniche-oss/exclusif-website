/**
 * Every API path this site calls — the storefront surface only.
 * Paths are relative to `${API_ORIGIN}/api/v1` on the server and to this
 * site's own `/api/v1` BFF in the browser — HawiliERP's storefront routes,
 * the same as the live Zuriè shop's. The business is picked by this site's
 * domain (X-Storefront-Host), never by a slug in the path.
 * Add a path here first, then a thin method on the matching service.
 */
export const API_ENDPOINTS = {
  settings: {
    public: "/storefront/settings",
  },
  categories: {
    // A HawiliERP category is a house.
    list: "/storefront/categories",
  },
  products: {
    // A HawiliERP product is one bottle size; sizes of a scent are grouped here.
    list: "/storefront/products",
    bySlug: (slug: string) => `/storefront/products/${encodeURIComponent(slug)}`,
    reviews: (productId: string | number) =>
      `/storefront/products/${encodeURIComponent(String(productId))}/reviews`,
  },
  faq: {
    list: "/storefront/faq",
  },
  currencies: {
    publicList: "/storefront/currencies",
  },
  orders: {
    create: "/storefront/orders",
    confirmation: (orderNumber: string) =>
      `/storefront/orders/${encodeURIComponent(orderNumber)}/confirmation`,
    /**
     * Pay first, then show it: GET what the shopper sent and what the order
     * still owes; POST (multipart) a payment reference and/or receipt photo.
     * Theirs by account, or a guest's by the order's email.
     */
    paymentConfirmations: (orderNumber: string) =>
      `/storefront/orders/${encodeURIComponent(orderNumber)}/payment-confirmations`,
  },
  coupons: {
    preview: "/storefront/coupons/preview",
  },
  newsletter: {
    subscribe: "/storefront/newsletter",
    unsubscribe: "/storefront/newsletter/unsubscribe",
  },
  enquiries: {
    create: "/storefront/contact",
  },
  /**
   * A shopper's account at THIS shop: it lives in the shop's own business
   * (HawiliERP, 2026-12-21), so the same email may have another account, with
   * its own password, at another shop.
   */
  customerAuth: {
    login: "/customer/auth/login",
    register: "/customer/auth/register",
    logout: "/customer/auth/logout",
    currentUser: "/customer/auth/user",
    forgotPassword: "/customer/auth/forgot-password",
    resetPassword: "/customer/auth/reset-password",
    changePassword: "/customer/auth/change-password",
    googleRedirect: "/customer/auth/google/redirect",
  },
  account: {
    profile: "/account/profile",
    self: "/account/self",
    orders: "/account/orders",
    order: (orderNumber: string) => `/account/orders/${encodeURIComponent(orderNumber)}`,
  },
} as const;
