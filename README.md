# Sevren

A minimal menswear storefront for Sevren, a made-up Colombo label of linen shirts, chinos, polos and easy tailoring, with a small backend for orders and a mock checkout. Prices are in LKR. It is the second brand site for the Polysocial platform and mirrors `brand_site_1` (Luna Glow): static pages plus Vercel functions in `api/`, and Neon Postgres.

## Run it locally

Needs Node.js 20 or newer.

```sh
npm install
cp .env.example .env.local   # optional: set DATABASE_URL, POLYSOCIAL_API_KEY
npm run dev                  # http://localhost:3000
npm test
```

Without `DATABASE_URL`, orders are kept in memory until the server stops.

## Pages (`public/`)

| Page | What it is |
|---|---|
| `/` | Home: hero, new-season essentials, category tiles, The Weekday Set, journal, newsletter |
| `/shop` | All ten pieces, filter by category (`/shop?c=Shirts`) |
| `/product?p=<slug>` | Product page: size picker, size guide, fabric and fit, care, and "Check the truth" above "Add to bag" |
| `/checkout` | Contact, Sri Lankan address (25 districts), delivery, payment, promo code |
| `/order?id=…&key=…` | Order confirmation |
| `/about`, `/help` | Brand story and photo credits; size guide, delivery, exchanges, FAQ, contact |
| `/admin` | Redirects to the brand's Ads Manager on the platform (`https://ramith.xyz/ads/`), where orders are managed |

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

Tables (created on first use): `customers`, `orders`, `conversion_events`, `subscribers`. Order numbers look like `SV-24817-K3Q`.

**Pricing:** standard delivery LKR 450, free from LKR 10,000; next-day LKR 950 (Colombo, Gampaha, Kalutara only). Demo promo codes: `SEVREN10` (10% off), `WELCOME1000` (LKR 1,000 off over LKR 12,000).

**Mock payment** (`lib/payment.js`): this is a prototype, so checkout asks for no card details. Pressing Pay places the order as paid and reports the purchase to Polysocial, and cash on delivery leaves the payment pending. To take real payments, replace `charge()` with a gateway such as PayHere and keep its return shape.

## Polysocial hooks

- **Orders in the Ads Manager.** The site has no admin of its own. `lib/store-sync.js` sends each order and newsletter signup to the platform (`POST /api/truth/store`, with the brand key), and once per server instance every order and subscriber so far plus a retry of unsent purchase events. The brand signs in to the platform's Ads Manager at `/ads/` to see orders, customers and events, and to mark orders shipped, delivered, cancelled or paid. The order's access key, visitor and click ids stay on this site.

- **Customer identity.** Each browser gets a visitor id (`sv_vid`, like Meta's `_fbp`). A `?psclid=` on any landing URL is stored for 28 days (like `fbclid`). Both are saved on the order with the customer's email and phone (`assets/js/polysocial.js`).
- **Order completed.** `lib/hooks.js` → `onOrderCompleted(order)` runs after every order. Add follow-ups here, such as an order email or a WhatsApp confirmation.
- **Conversions API.** `lib/conversions.js` builds a Meta CAPI-style `Purchase` event: `event_id` is the order id, `user_data` has SHA-256 hashed email, phone, name, city and visitor id, plus the raw `psclid`, and `custom_data` has the value in LKR and the contents. Each line's `id` is the size variant sold (`SV-LS01-M`) and its `item_group_id` the product (`SV-LS01`). Every event is saved to `conversion_events` first, then POSTed to the platform's Truth API, `POLYSOCIAL_API_URL/api/truth/conversions` (default `https://ramith.xyz`), as `{brand_id, data: [event]}` with `Authorization: Bearer POLYSOCIAL_API_KEY`. The browser sends its own `Purchase` with the same `event_id`, so the platform drops the duplicate. The platform turns each purchase line into a verified purchase, matched to the shopper by their phone hash.
- **Catalog.** `lib/truth.js` sends the catalog (names, prices, fabric, fit, care, sizes and size guides) to `POLYSOCIAL_API_URL/api/truth/catalog`, so the Truth chat describes each piece from the brand's own data. It runs on the first order after each deploy.
- **Truth API chat.** Every product page has a **Check the truth** button above **Add to bag** (`<div class="truth-slot" data-truth-sku="…">`, filled by `https://ramith.xyz/truth/embed.js`, see `TRUTH` in `assets/js/polysocial.js`). It opens the platform's Truth chat over the page: what verified buyers say about the piece (fit, fabric, how it held up), how it compares with what the shopper already bought (after signing in with an emailed code), and a chance to review their own purchases. The chat runs on the platform's domain in an iframe, so this site never sees it. The button and chat look the same on every brand: the coral Polysocial **Check the truth** button, styled by the platform.
- **For AI shopping agents.** `/.well-known/polysocial.json` points to the platform's evidence API for this brand: verified reviews per product, as JSON.

### Connect to the platform

1. In the platform's `/admin → Brands`, add Sevren with the id `sevren` and press **Issue key**.
2. Here, set `POLYSOCIAL_API_KEY` to that key (and `POLYSOCIAL_API_URL` if the platform isn't at `https://ramith.xyz`), then redeploy.
3. In the platform's `/admin → Brands`, press **Ads Manager password** and give it to the brand. The catalog, every earlier order and subscriber, and any unsent purchase events go to the platform on the next order or newsletter signup.

## Deploy (its own Vercel project)

1. On Vercel, choose **Add New → Project** and import this repository. Set the Framework Preset to **Other** and leave the build settings empty (`vercel.json` serves `public/` with clean URLs).
2. Go to **Storage → Create Database → Neon**, and connect it to the project. This sets `DATABASE_URL`.
3. Under Environment Variables, add `POLYSOCIAL_API_KEY` (see above), then redeploy.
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
