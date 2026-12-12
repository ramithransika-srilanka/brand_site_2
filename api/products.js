// GET /api/products          -> the whole catalog
// GET /api/products?slug=... -> one product
import { PRODUCTS, SIZE_GUIDES, getProduct, publicProduct } from "../lib/catalog.js";
import { json, handle } from "../lib/http.js";

export const GET = handle(async (request) => {
  const slug = new URL(request.url).searchParams.get("slug");
  const cache = { "Cache-Control": "public, max-age=60, s-maxage=300" };
  if (slug) {
    const p = getProduct(slug);
    return p ? json({ product: publicProduct(p), sizeGuides: SIZE_GUIDES }, 200, cache) : json({ error: "Product not found." }, 404);
  }
  return json({ products: PRODUCTS.map(publicProduct), sizeGuides: SIZE_GUIDES }, 200, cache);
});
