/**
 * Every API path this site calls — the storefront surface only.
 * Paths are relative to `${API_ORIGIN}/api` on the server and to this
 * site's own `/api` BFF in the browser.
 * Add a path here first, then a thin method on the matching service.
 */
export const API_ENDPOINTS = {
  settings: {
    public: "/storefront/settings",
  },
  categories: {
    list: "/storefront/exclusif/houses",
  },
  products: {
    list: "/storefront/exclusif/fragrances",
    bySlug: (slug: string) => `/storefront/exclusif/fragrances/${encodeURIComponent(slug)}`,
    reviews: (productId: string | number) =>
      `/storefront/zurie/products/${encodeURIComponent(String(productId))}/reviews`,
  },
  faq: {
    list: "/storefront/faq",
  },
  currencies: {
    publicList: "/storefront/currencies",
  },
  orders: {
    create: "/storefront/exclusif/orders",
    confirmation: (orderNumber: string) =>
      `/storefront/exclusif/orders/${encodeURIComponent(orderNumber)}`,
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
  /** Customer accounts — not used by the site yet (Phase 2). */
  customerAuth: {
    login: "/customer/auth/login",
    register: "/customer/auth/register",
    logout: "/customer/auth/logout",
    currentUser: "/customer/auth/user",
    forgotPassword: "/customer/auth/forgotPassword",
    resetPassword: "/customer/auth/resetPassword",
    changePassword: "/customer/auth/changePassword",
  },
} as const;
