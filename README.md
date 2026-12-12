# Sevren

A minimal menswear storefront for Sevren, a made-up Colombo label of linen shirts, chinos, polos and easy tailoring, with a small backend for orders and a mock checkout. Prices are in LKR. It is the second brand site for the Polysocial platform and mirrors `brand_site_1` (Luna Glow): static pages plus Vercel functions in `api/`, and Neon Postgres.

## Run it locally

Needs Node.js 20 or newer.

```sh
npm install
cp .env.example .env.local   # optional: set ADMIN_PASSWORD, DATABASE_URL
npm run dev                  # http://localhost:3000
npm test
```

Without `DATABASE_URL`, orders are kept in memory until the server stops.

## Pages (`public/`)

| Page | What it is |
|---|---|
| `/` | Home: hero, new-season essentials, category tiles, The Weekday Set, journal, newsletter |
| `/shop` | All ten pieces, filter by category (`/shop?c=Shirts`) |
| `/product?p=<slug>` | Product page: size picker, size guide, fabric and fit, care, and the Truth API slot |
| `/checkout` | Contact, Sri Lankan address (25 districts), delivery, payment, promo code |
| `/order?id=…&key=…` | Order confirmation |
| `/about`, `/help` | Brand story and photo credits; size guide, delivery, exchanges, FAQ, contact |
| `/admin` | Orders and conversion events (password: `ADMIN_PASSWORD`) |

The bag is a slide-out drawer kept in `localStorage` as `[{slug, size, qty}]`. Product cards have a quick-add size row on hover. Brand assets are in `public/assets/brand/` (logos as SVG with outlined lettering, plus favicons). Fonts are Cormorant Garamond and Manrope, self-hosted under the SIL Open Font License.

## Sizes

Each product in `lib/catalog.js` has `options`: one list for most pieces (`Size` S–XXL, or `Waist` 30–38), two for a set (`Shirt` and `Waist`). The chosen values joined with ` / ` are the line's `size` (`"M"`, `"M / 32"`). The server checks the size against the catalog, and each size is its own line with a variant SKU such as `SV-LS01-M` or `SV-SET01-M-32`. That SKU is what goes into the Purchase event's `content_ids`. Size guides are in `SIZE_GUIDES` and are served with `/api/products`.

## Backend (`api/`, `lib/`)

| Endpoint | Purpose |
|---|---|
| `GET /api/products` | Catalog and size guides (`lib/catalog.js`) |
| `POST /api/checkout` `{action: "quote"}` | Prices the bag on the server: subtotal, promo, delivery, total |
| `POST /api/checkout` `{action: "place"}` | Validates, takes the mock payment, saves customer and order, runs the order-completed hook |
| `GET /api/orders?id&key` | One order, for the confirmation page |
| `POST /api/subscribe` | Newsletter signup |
| `POST /api/events` | Browser events (ViewContent, AddToCart, InitiateCheckout, Purchase) |
| `GET/POST /api/admin` | Orders list, status updates, conversion events, resend |

Tables (created on first use): `customers`, `orders`, `conversion_events`, `subscribers`. Order numbers look like `SV-24817-K3Q`.

**Pricing:** standard delivery LKR 450, free from LKR 10,000; next-day LKR 950 (Colombo, Gampaha, Kalutara only). Demo promo codes: `SEVREN10` (10% off), `WELCOME1000` (LKR 1,000 off over LKR 12,000).

**Mock payment** (`lib/payment.js`): card `4242 4242 4242 4242` is approved, `4000 0000 0000 0002` is declined, and cash on delivery leaves the payment pending. Only the card brand and last four digits are stored. To take real payments, replace `charge()` with a gateway such as PayHere and keep its return shape.

## Polysocial hooks

- **Customer identity.** Each browser gets a visitor id (`sv_vid`, like Meta's `_fbp`). A `?psclid=` on any landing URL is stored for 28 days (like `fbclid`). Both are saved on the order with the customer's email and phone (`assets/js/polysocial.js`).
- **Order completed.** `lib/hooks.js` → `onOrderCompleted(order)` runs after every order. Add follow-ups here, such as an order email or a WhatsApp confirmation.
- **Conversions API.** `lib/conversions.js` builds a Meta CAPI-style `Purchase` event: `event_id` is the order id, `user_data` has SHA-256 hashed email, phone, name, city and visitor id, plus the raw `psclid`, and `custom_data` has the value in LKR and the contents (variant SKUs). Every event is saved to `conversion_events` first. When `POLYSOCIAL_CONVERSIONS_URL` is set, it is POSTed there as `{brand_id, data: [event]}` with `Authorization: Bearer POLYSOCIAL_API_KEY`. `brand_id` defaults to `sevren`. The browser sends its own `Purchase` with the same `event_id`, so the platform can drop the duplicate.
- **Truth API.** Product pages have `<div class="truth-slot" data-truth-sku="…">`. It stays hidden until `TRUTH.scriptUrl` in `assets/js/polysocial.js` is set (or `window.SEVREN_TRUTH` before it loads). The embed is then loaded and `window.PolysocialTruth.mount(el, {brandId, sku, visitorId})` is called for each slot.

## Deploy (its own Vercel project)

1. On Vercel, choose **Add New → Project** and import this repository. Set the Framework Preset to **Other** and leave the build settings empty (`vercel.json` serves `public/` with clean URLs).
2. Go to **Storage → Create Database → Neon**, and connect it to the project. This sets `DATABASE_URL`.
3. Under Environment Variables, add `ADMIN_PASSWORD`, then redeploy.
4. When the domain is ready, add it under **Settings → Domains**.

## Photo credits

All photographs are from [Pexels](https://www.pexels.com) and used under the [Pexels License](https://www.pexels.com/license/), which allows free commercial use without attribution. We credit the photographers anyway, here and on `/about#credits`. Images were cropped to 4:5 (2:1 for the wardrobe banner) and converted to WebP.

| Used for | Photographer | Source |
|---|---|---|
| Home hero | emre keshavarz | https://www.pexels.com/photo/5145182/ |
| Coastline Linen Shirt | dayong tien | https://www.pexels.com/photo/22441278/ |
| Natural Linen Overshirt | dayong tien | https://www.pexels.com/photo/22441291/ |
| Popover Linen Shirt | dayong tien | https://www.pexels.com/photo/22441297/ |
| Sage Oxford Shirt | Ron Lach | https://www.pexels.com/photo/9594940/ |
| Camp Collar Shirt | Bùi Hoàng Long | https://www.pexels.com/photo/17251247/ |
| Piqué Knit Polo | Beard Kid | https://www.pexels.com/photo/17089178/ |
| Essential Tee | Estefania Milazzo | https://www.pexels.com/photo/17858292/ |
| Everyday Chino | Ron Lach | https://www.pexels.com/photo/9464625/ |
| Unstructured Linen Blazer | Alexander Mass | https://www.pexels.com/photo/32427323/ |
| The Weekday Set | Manish Jangid | https://www.pexels.com/photo/27584193/ |
| Tailoring tile | Elif | https://www.pexels.com/photo/18031037/ |
| Trousers tile | Prayoon Sajeev | https://www.pexels.com/photo/2897539/ |
| Shirts tile | Vitor Lopes | https://www.pexels.com/photo/8655593/ |
| Journal and About, linen | Kanishka M Gunathunga | https://www.pexels.com/photo/15471821/ |
| Journal and About, overshirts | Ivan S | https://www.pexels.com/photo/7671168/ |
| About, wardrobe | Dương Nhân | https://www.pexels.com/photo/41340968/ |

The brand, products, copy, prices, address and phone number are made up for this demo.
