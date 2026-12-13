// POST /api/checkout {action: "quote", items, promoCode, shippingMethod}
//   -> the priced bag (subtotal, discount, delivery, total), for the bag and checkout pages.
// POST /api/checkout {action: "place", checkoutId, items, promoCode, shippingMethod,
//                     customer, address, payment, visitorId, clickId}
//   -> places the order with a mock payment and reports the purchase (lib/hooks.js).
import { waitUntil } from "@vercel/functions";
import { priceCart, placeOrder, publicOrder, CheckoutError, QuoteError, PaymentError } from "../lib/checkout.js";
import { json, readJson, clientIp, handle } from "../lib/http.js";

export const POST = handle(async (request) => {
  const body = await readJson(request);
  try {
    if (body.action === "quote") return json({ quote: priceCart(body) });
    if (body.action !== "place") return json({ error: "Unknown action." }, 400);

    const ctx = {
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent"),
      sourceUrl: typeof body.eventSourceUrl === "string" ? body.eventSourceUrl.slice(0, 300) : undefined,
      siteUrl: new URL(request.url).origin, // this site, for the catalog's product links (lib/hooks.js)
    };
    const { order, eventId, hook } = await placeOrder(body, ctx);
    if (hook) waitUntil(hook.catch((err) => console.error("order hook failed", err)));
    return json({ order: { ...publicOrder(order), accessKey: order.accessKey }, eventId }, 201);
  } catch (err) {
    if (err instanceof CheckoutError || err instanceof QuoteError || err instanceof PaymentError) {
      return json({ error: err.message, field: err.field }, err instanceof PaymentError ? 402 : 400);
    }
    throw err;
  }
});
