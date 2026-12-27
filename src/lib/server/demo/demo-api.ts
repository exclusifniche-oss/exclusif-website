import data from "@/lib/server/demo/demo-data.json";

/**
 * DEMO CATALOGUE — development and design review only.
 *
 * With HAWILI_DEMO_CATALOG=1 the site answers every `storefront/*` call from
 * demo-data.json (the approved Base44 prototype's sample houses and
 * fragrances, in exactly the shape HawiliERP returns) instead of calling the
 * API. It lets the site be built and reviewed before the Exclusif business
 * exists in HawiliERP. Nothing here runs unless that variable is set, and it
 * must never be set on the live site.
 *
 * The list response has exactly the fields HawiliERP's list resource sends
 * today, so the demo exercises the same path the live site will (the
 * catalogue then reads each product's detail). HAWILI_DEMO_LIST_SHAPE=b5
 * adds the fields backend item B5 proposes for the list instead.
 */

type Json = Record<string, unknown>;
type DemoProduct = (typeof data.products)[number];

export type DemoResponse = { status: number; body: unknown };

const ok = (payload: unknown, meta?: Json): DemoResponse => ({
  status: 200,
  body: { success: true, data: payload, ...(meta ? { meta } : {}) },
});

const notFound = (message = "Not found."): DemoResponse => ({
  status: 404,
  body: { success: false, message },
});

const invalid = (errors: Record<string, string[]>): DemoResponse => ({
  status: 422,
  body: { success: false, message: Object.values(errors).flat().join(" "), errors },
});

const listShape = (p: DemoProduct) => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  price: p.price,
  salePrice: p.salePrice,
  vatExempted: p.vatExempted,
  featuredImageUrl: p.imageUrls[0] ?? null,
  category: p.category,
  stockStatus: p.stockStatus,
  hasVariants: false,
  ...(process.env.HAWILI_DEMO_LIST_SHAPE === "b5"
    ? {
        // Proposed additions to PublicProductListResource (B5):
        shortDescription: p.shortDescription,
        specifications: p.specifications,
        sizes: p.sizes,
        imageUrls: p.imageUrls,
        featured: p.featured,
        bestSeller: p.bestSeller,
        newArrival: p.newArrival,
      }
    : {}),
});

const orders = new Map<string, Json>();
let orderSeq = 1000;

const listProducts = (query: Json): DemoResponse => {
  let rows = [...data.products];
  const ids = String(query.ids ?? "").split(",").filter(Boolean);
  if (ids.length) rows = rows.filter((p) => ids.includes(String(p.id)));
  const search = String(query.search ?? "").trim().toLowerCase();
  if (search) {
    rows = rows.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(search));
  }
  if (query.newArrival === "true" || query.newArrival === true) rows = rows.filter((p) => p.newArrival);
  if (query.bestSeller === "true" || query.bestSeller === true) rows = rows.filter((p) => p.bestSeller);
  if (query.featured === "true" || query.featured === true) rows = rows.filter((p) => p.featured);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 24));
  const page = Math.max(1, Number(query.page) || 1);
  const slice = rows.slice((page - 1) * pageSize, page * pageSize);
  return ok(slice.map(listShape), { count: rows.length, page, pageSize });
};

const createOrder = (body: Json): DemoResponse => {
  const errors: Record<string, string[]> = {};
  if (!String(body.customerName ?? "").trim()) errors.customerName = ["Please enter your name."];
  if (!String(body.customerPhone ?? "").trim()) errors.customerPhone = ["Please enter a phone number."];
  const items = Array.isArray(body.items) ? (body.items as Json[]) : [];
  if (!items.length) errors.items = ["Your bag is empty."];
  if (Object.keys(errors).length) return invalid(errors);

  let total = 0;
  const lines = items.map((item, index) => {
    const product = data.products.find((p) => p.id === Number(item.productId));
    if (!product) throw new Error("unknown product");
    const unit = product.salePrice ?? product.price;
    const quantity = Math.max(1, Number(item.quantity) || 1);
    total += unit * quantity;
    return {
      id: index + 1,
      productId: product.id,
      productName: product.name,
      variantLabel: (item.variantLabel as string) ?? product.sizes[0] ?? null,
      quantity,
      unitSellingPrice: unit,
      lineTotal: unit * quantity,
    };
  });
  const code = String(body.couponCode ?? "").toUpperCase();
  const pct = (data.coupons as Record<string, number>)[code] ?? 0;
  const discount = Math.round((total * pct) / 100);
  const now = new Date();
  const orderNumber = `EX-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}-${++orderSeq}`;
  const order = {
    id: orderSeq,
    orderNumber,
    status: "new",
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    whatsappNumber: body.whatsappNumber ?? null,
    customerEmail: body.customerEmail ?? null,
    totalAmount: total - discount,
    discountAmount: discount,
    vatAmount: 0,
    items: lines,
    createdAt: now.toISOString(),
  };
  // The order's own key, as HawiliERP sends it: with the checkout's answer only.
  const accessKey = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  orders.set(orderNumber, { ...order, accessKey });
  return { status: 201, body: { success: true, data: { ...order, accessKey } } };
};

/** Answers one API call; null when the path is not part of the demo. */
export const demoApiResponse = (
  method: string,
  path: string,
  query: Json = {},
  body: Json = {},
): DemoResponse | null => {
  const clean = path.replace(/^\/+/, "").replace(/^api\/v1\//, "").split("?")[0];
  const m = method.toUpperCase();
  let match: RegExpMatchArray | null;

  if (m === "GET" && clean === "storefront/settings") return ok(data.settings);
  if (m === "GET" && clean === "storefront/categories") return ok(data.categories);
  if (m === "GET" && clean === "storefront/faq") return ok(data.faq);
  if (m === "GET" && clean === "storefront/currencies") return ok(data.currencies);
  if (m === "GET" && clean === "storefront/products") return listProducts(query);
  if (m === "GET" && (match = clean.match(/^storefront\/products\/(\d+)\/reviews$/))) {
    return ok((data.reviews as Record<string, unknown[]>)[match[1]] ?? []);
  }
  if (m === "GET" && (match = clean.match(/^storefront\/products\/([^/]+)$/))) {
    const product = data.products.find((p) => p.slug === decodeURIComponent(match![1]));
    return product ? ok(product) : notFound("Product not found.");
  }
  if (m === "POST" && clean === "storefront/coupons/preview") {
    const pct = (data.coupons as Record<string, number>)[String(body.code ?? "").toUpperCase()];
    const subtotal = Number(body.subtotal) || 0;
    return pct
      ? ok({ valid: true, discountAmount: Math.round((subtotal * pct) / 100) })
      : invalid({ code: ["That code is not recognised."] });
  }
  if (m === "POST" && clean === "storefront/orders") return createOrder(body);
  if (m === "GET" && (match = clean.match(/^storefront\/orders\/([^/]+)\/confirmation$/))) {
    const stored = orders.get(decodeURIComponent(match[1]));
    const byKey = Boolean(stored && query.key && query.key === stored.accessKey);
    const byEmail = Boolean(stored?.customerEmail && String(stored.customerEmail).toLowerCase() === String(query.email ?? "").toLowerCase());
    if (!stored || (!byKey && !byEmail)) return notFound("We could not find that order.");
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { accessKey, ...order } = stored;
    return ok(order);
  }
  if (m === "POST" && (clean === "storefront/newsletter" || clean === "storefront/contact")) {
    return ok({ received: true });
  }
  if (m === "POST" && clean === "storefront/newsletter/unsubscribe") return ok({ unsubscribed: true });
  return null;
};
