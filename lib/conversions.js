// Purchase reporting to the Polysocial platform, modelled on Meta's
// Conversions API: each event has a name, a time, an event_id (used to drop
// duplicates when the browser reports the same event), hashed user_data and
// custom_data with the value and contents.
//
// Every event is first saved to the conversion_events table (an outbox), then
// POSTed to the platform's Truth API (<POLYSOCIAL_API_URL>/api/truth/conversions,
// see lib/truth.js) once POLYSOCIAL_API_KEY is set. Until then, events stay in
// the table with status "stored", and is resent once per server instance (lib/store-sync.js).
import { repo } from "./db.js";
import { hashedUserData } from "./identity.js";
import { CURRENCY, getProduct } from "./catalog.js";
import { conversionsUrl, brandId } from "./truth.js";

export const BROWSER_EVENTS = new Set(["ViewContent", "AddToCart", "InitiateCheckout", "Purchase"]);

export function purchaseEvent(order, { ip, userAgent, sourceUrl } = {}) {
  const a = order.shippingAddress || {};
  return {
    event_name: "Purchase",
    event_time: Math.floor(new Date(order.createdAt).getTime() / 1000),
    event_id: order.id,
    action_source: "website",
    event_source_url: sourceUrl || undefined,
    user_data: hashedUserData({
      email: order.email,
      phone: order.phone,
      firstName: a.firstName,
      lastName: a.lastName,
      city: a.city,
      postalCode: a.postalCode,
      visitorId: order.visitorId,
      clickId: order.clickId,
      ip,
      userAgent,
    }),
    custom_data: {
      currency: order.currency || CURRENCY,
      value: order.total,
      order_id: order.number,
      content_type: "product",
      content_ids: order.items.map((i) => i.sku),
      // id is the size variant sold (SV-LS01-M); item_group_id is the product (SV-LS01),
      // which the product page's Truth chat asks about.
      contents: order.items.map((i) => ({ id: i.sku, item_group_id: getProduct(i.slug)?.sku, variant: i.size, quantity: i.qty, item_price: i.unitPrice, title: i.name })),
      num_items: order.items.reduce((s, i) => s + i.qty, 0),
      payment_method: order.paymentMethod,
      payment_status: order.paymentStatus,
      promo_code: order.promoCode || undefined,
    },
  };
}

async function post(event) {
  const endpoint = conversionsUrl();
  if (!endpoint) return { skipped: true };
  const body = { brand_id: brandId(), data: [event] };
  if (process.env.POLYSOCIAL_TEST_EVENT_CODE) body.test_event_code = process.env.POLYSOCIAL_TEST_EVENT_CODE;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.POLYSOCIAL_API_KEY || ""}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return { ok: true };
}

// Saves the event, then tries to deliver it. Never throws: reporting must
// not break a checkout.
export async function report(event, { source = "server", orderId } = {}) {
  try {
    const id = await repo.saveEvent({ eventId: event.event_id, eventName: event.event_name, source, orderId, payload: event });
    if (id == null) return { duplicate: true };
    try {
      const r = await post(event);
      if (!r.skipped) await repo.markEvent(id, { ok: true });
      return { id, ...r };
    } catch (err) {
      await repo.markEvent(id, { ok: false, error: String(err.message || err).slice(0, 300) });
      return { id, error: true };
    }
  } catch (err) {
    console.error("conversion report failed", err);
    return { error: true };
  }
}

export async function resend(events) {
  let sent = 0;
  for (const e of events) {
    try {
      const r = await post(e.payload);
      if (r.skipped) return { sent, skipped: true };
      await repo.markEvent(e.id, { ok: true });
      sent++;
    } catch (err) {
      await repo.markEvent(e.id, { ok: false, error: String(err.message || err).slice(0, 300) });
    }
  }
  return { sent };
}
