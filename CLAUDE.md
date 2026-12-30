# Exclusif storefront — CLAUDE.md

Read this before exploring the repo. It is the customer-facing website for
Exclusif (niche perfume, Dar es Salaam), a business ("organization") inside
**HawiliERP**. Sibling repos:

| Repo                          | What it is                                  |
| ----------------------------- | ------------------------------------------- |
| `c:\work\perfume-website`     | this repo — the Exclusif storefront          |
| `c:\work\zurie`               | Zurie's storefront — where the plumbing here came from |
| `c:\work\hawilierp\backend`   | the Laravel API (read its CLAUDE.md before any backend work) |
| `c:\work\hawilierp\frontend`  | HawiliERP, the business system staff use     |

No backend code lives here, ever. The design source of truth is the approved
Base44 prototype (exclusif-scent-edit.base44.app); tokens are in
`src/theme/tokens.ts`.

## Stack and rules (same as Zurie)

Next.js 15 App Router, TypeScript, MUI 7 + Emotion (`sx` + theme — no CSS
files, no hex values in components: use `brand.*` from `theme/tokens.ts`),
TanStack Query for browser fetching, Zustand for the persisted bag/wishlist/
currency, zod, `motion` via `components/motion` only. Icons: lucide-react,
re-exported from `components/ui/icons.tsx` (the only place to import them).

## How data flows

- **Catalogue pages are server-rendered** from `services/catalog/catalog.service.ts`:
  it reads `GET storefront/categories` + every page of `GET storefront/products`,
  and builds the shop's vocabulary in `features/catalog/build-catalog.ts`:
  category → **House**, products with the same house + name (sizes stripped)
  → one **Fragrance** with several **SizeOption**s, `specifications`
  "Key: Value" lines → the scent profile (`features/catalog/specs.ts`).
  Cached per host for 60 s (`services/api/ssr-cache.ts`).
- **Filtering/sorting/paging run on the server over the whole catalogue**
  (`features/catalog/query.ts`), driven by URL params. Fine for a boutique
  catalogue; move it to the API if it ever passes a few hundred products.
- **A search is ranked** (`searchScore` in `features/catalog/query.ts`, 2026-12-30):
  the name, then the house, then the notes / family / concentration; equal ones
  newest first. `/shop?q=` sorts by it ("Relevance", offered only in a search)
  and the header's search shows the two groups (`features/catalog/search.ts`) —
  one rule, so the counts agree. Small typos are forgiven only when nothing
  matches as typed (`searchFragrances`); `getCatalogForSearch` keeps the exact
  check, so a guess never hides that the cached catalogue is behind.
- **The list resource lacks specifications/sizes/flags today**, so the
  catalogue also reads each product's detail (`enrichFromDetail`, ≤300
  products). Backend item B5 removes that cost.
- **Browser calls** go to this site's `/api/v1/*` BFF (shared with Zurie,
  `lib/server/bff/*`, keep in sync) or to its own small routes: `/api/search`,
  `/api/bag` (live prices), `/api/fragrances` (wishlist).
- **Settings** (brand, contact, homepage hero, policies, tax, legal) come from
  `GET storefront/settings` via `contentService.getSettingsBundle()` and
  `useSiteSettings()`. Never hardcode a phone, email, hero or policy text.
- **Checkout** = `POST storefront/orders` (guest, no payment online — staff
  confirm by phone/WhatsApp, like Zurie). Delivery area/address/gift fields are
  sent but **HawiliERP drops them until backend item B3**; the thank-you page
  keeps them in sessionStorage (`features/cart/last-order.ts`). Delivery zones
  are a placeholder list in `features/cart/delivery-zones.ts`.

## Demo catalogue

`HAWILI_DEMO_CATALOG=1` (`npm run dev:demo`) makes `instrumentation.ts`
install `lib/server/demo/demo-api.ts` as the API transport for server code and
the BFF. Data: `demo-data.json`, generated from the Base44 prototype's sample
data in HawiliERP's exact response shapes. Server-only (verified: no client
chunk contains it). Never set it in production.

## Backend items this shop needs (hawilierp/backend)

| # | What | Why |
|---|------|-----|
| B3 | Store delivery area, address, fee and gift message on website orders (+ delivery zones as rows) | today they are dropped |
| B4 | Email the customer when an order is placed / changes status; per-tenant mail sender | customers get no email |
| B5 | Add `specifications`, `sizes`, `shortDescription`, `imageUrls`, `featured`, `bestSeller`, `newArrival` to `PublicProductListResource` | removes N detail calls per catalogue refresh |
| — | Setup: Exclusif organization + `domain` + `online_store` package; its origin in `SANCTUM_STATEFUL_DOMAINS`; this host's IP in `TRUSTED_PROXIES`; check Zurie has its own `organizations.domain` first | tenant resolution |
| B5b | Accounts (later): per-shop account links, password-reset link via `storefrontRedirectOrigin`, Google redirect per host | Zurie customers would collide |

## Conventions

- New page: `src/app/(public)/<page>/page.tsx` (server) → client parts in
  `src/features/<domain>/`.
- New API path: `services/api/endpoints.ts` first, then a thin service method.
- Every money amount from the API is TZS; display with `useMoney().format()`.
- Shared-with-Zurie files (fix both): `lib/server/bff/*`, `services/api/{client,config,media-url,idempotency,ssr-cache}.ts`,
  `components/{bot-guard,cookie-consent,analytics*}.tsx`, `components/motion/*`, `utils/{currency,vat,phone,safe-redirect}.ts`.
  (`bff.test.ts` here has one expectation fixed: same-host OAuth redirects come back relative — Zurie's copy still expects absolute.)

## Checks

```
npx tsc --noEmit && npm run lint && npm run test && npm run build
```
Build into another folder while a dev server runs: `NEXT_DIST_DIR=.next-prod`.
