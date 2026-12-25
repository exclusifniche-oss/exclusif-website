# Exclusif — niche and designer perfume storefront

The customer-facing shop for **Exclusif**, a Dar es Salaam boutique of
niche and designer perfume houses. Built from the approved Base44 design
(exclusif-scent-edit.base44.app) with the same stack as the Zurie storefront:
Next.js 15 (App Router), TypeScript, MUI 7 + Emotion, TanStack Query,
Zustand, zod and motion.

There is no backend here. Products, stock, prices, orders, coupons, FAQ and
the shop's settings all live in **HawiliERP** (Exclusif is one business in
it); this site reads them over HTTP through its own BFF. Read `CLAUDE.md`
before changing code.

## Run it

```bash
npm install
npm run dev:demo      # http://localhost:3000 with the demo catalogue (no API needed)
npm run dev           # against NEXT_PUBLIC_API_ORIGIN (.env.local)
```

Copy `.env.example` to `.env.local` first. `dev:demo` serves the prototype's
24 sample fragrances from `src/lib/server/demo/` in exactly the shape
HawiliERP returns — for building and design review only.

## Checks before calling anything done

```bash
npx tsc --noEmit
npm run lint
npm run test
npm run build
```

## How staff fill the shop (in HawiliERP)

| On the site      | In HawiliERP                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| A house          | a **category**: name, image, and a description (format below)                                      |
| A fragrance      | one **product per bottle size**, same name, same category — e.g. "Oud Noor" 50 ml and "Oud Noor" 100 ml |
| Size             | the product's size, or a specification line `Size: 50 ml`                                          |
| Price / sale     | the product's price and sale price (each size has its own)                                         |
| Profile          | the product's **specifications**, one `Key: Value` per line (below)                                |
| Tagline / story  | short description / description                                                                    |
| New / Bestseller | the product's New arrival / Best seller ticks                                                      |
| Hero, contacts, delivery & returns text, About us | Settings → Homepage / Contact / Policies / Brand                  |
| FAQ              | Online store → FAQ                                                                                 |

House description:

```
Country: France
Founded: 1998
Summary: One or two sentences for cards and the home page.

First paragraph of the house's story.

Second paragraph.
```

Product specifications (every line optional):

```
Concentration: Eau de Parfum
Family: Floral            (Woody, Amber, Floral, Citrus, Gourmand, Leather, Aromatic, Musky)
Gender: Unisex            (Unisex, Feminine, Masculine)
Size: 50 ml
Top notes: Bergamot, Mandarin
Heart notes: Orange Blossom, Iris, Rose de Mai
Base notes: Sandalwood, White Musk, Vanilla
Key notes: Orange Blossom, Iris, Sandalwood
Longevity: 4              (1–5)
Sillage: 3                (1–5)
Seasons: Spring, Summer
Best worn: Day and night
Perfumer: Camille Aubert
Launched: 2023
```

## Deploying

Live at **https://exclusifniche.co.tz** (www. redirects to it), on cPanel +
Passenger (`app.js`). The account has no SSH, so GitHub builds the site on
every green push to `main` and publishes it to the `deploy-build` branch; a
cron job on the server (`~/bin/exclusif-pull-deploy.sh`) pulls it, checks it
and runs `./deploy.sh`. One-time setup, everyday commands and what to do when
a deploy is refused: [docs/RUNBOOK.md](docs/RUNBOOK.md).
