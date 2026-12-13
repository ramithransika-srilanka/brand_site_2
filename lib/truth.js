// The connection to the Polysocial platform's Truth API, from this site's backend.
//
//   POLYSOCIAL_API_URL   the platform, default https://ramith.xyz
//   POLYSOCIAL_API_KEY   this brand's key, issued in the platform's /admin > Brands
//   POLYSOCIAL_BRAND_ID  this brand's id on the platform, default "sevren"
//
// Purchases go to <platform>/api/truth/conversions (lib/conversions.js), and the catalog to
// <platform>/api/truth/catalog (syncCatalog below, from /admin > Polysocial). The product
// pages load the chat button from <platform>/truth/embed.js (assets/js/polysocial.js).
import { PRODUCTS, CURRENCY, SIZE_GUIDES } from "./catalog.js";

export const platformUrl = () => (process.env.POLYSOCIAL_API_URL || "https://ramith.xyz").replace(/\/+$/, "");
export const brandId = () => process.env.POLYSOCIAL_BRAND_ID || "sevren";

// Where purchase events go. POLYSOCIAL_CONVERSIONS_URL still wins when set.
export function conversionsUrl() {
  if (process.env.POLYSOCIAL_CONVERSIONS_URL) return process.env.POLYSOCIAL_CONVERSIONS_URL;
  return process.env.POLYSOCIAL_API_KEY ? `${platformUrl()}/api/truth/conversions` : null;
}

// The catalog as the platform's Truth chat sees it: what each piece is, its fabric, fit,
// sizes and size guide, so the chat can describe it from the brand's own data.
export function catalogPayload(siteUrl) {
  const site = String(siteUrl || "").replace(/\/+$/, "");
  return {
    brand_id: brandId(),
    replace: true,
    products: PRODUCTS.map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      price: p.price,
      currency: CURRENCY,
      url: site ? `${site}/product?p=${p.slug}` : undefined,
      image: site ? `${site}/assets/img/products/${p.image}-1200.webp` : undefined,
      description: `${p.tagline} ${p.description}`,
      details: {
        colour: p.colour,
        compare_at_price: p.compareAt || undefined,
        fabric: p.fabric,
        fit: p.fit,
        care: p.care,
        features: p.details,
        sizes: Object.fromEntries(p.options.map((o) => [o.name, o.values])),
        size_guide: (p.options.length > 1 ? ["tops", "waist"] : [p.sizeGuide]).map((k) => {
          const g = SIZE_GUIDES[k];
          return g && { title: g.title, columns: g.head, rows: g.rows, note: g.note };
        }).filter(Boolean),
      },
    })),
  };
}

export async function syncCatalog(siteUrl) {
  const key = process.env.POLYSOCIAL_API_KEY;
  if (!key) return { skipped: true };
  const res = await fetch(`${platformUrl()}/api/truth/catalog`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(catalogPayload(siteUrl)),
    // The platform processes each product as it stores the catalog (Luna Glow's 5 products
    // took over 10 seconds on 13 Dec 2026), so this waits up to a minute rather than giving up early.
    signal: AbortSignal.timeout(60000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
