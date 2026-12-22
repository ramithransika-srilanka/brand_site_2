// The shop's orders and newsletter signups, sent to the Polysocial platform so the brand
// manages them in its Ads Manager (<platform>/ads/), which replaced this site's own /admin.
// POST <platform>/api/truth/store with this brand's key (POLYSOCIAL_API_KEY):
//   - each order as it is placed, and each newsletter signup;
//   - once per server instance, every order and subscriber so far (so orders from before
//     the key was set, or a send that failed, still arrive), and a retry of purchase
//     events that didn't reach the platform.
// Order status is changed in the Ads Manager from then on, so nothing here reads it back.
import { repo } from "./db.js";
import { platformUrl, brandId } from "./truth.js";
import { resend } from "./conversions.js";

// What the platform gets of an order: the order details, and of the buyer only the email and
// phone number. No name, address, access key, visitor or click ids.
export function orderForPlatform(o) {
  return {
    id: o.id, number: o.number, email: o.email, phone: o.phone,
    status: o.status, paymentMethod: o.paymentMethod, paymentStatus: o.paymentStatus, paymentLabel: o.paymentLabel,
    currency: o.currency, subtotal: o.subtotal, discount: o.discount, shipping: o.shipping, total: o.total,
    promoCode: o.promoCode, shippingMethod: o.shippingMethod,
    items: (o.items || []).map((l) => ({ sku: l.sku, name: l.name, size: l.size, qty: l.qty, unitPrice: l.unitPrice, lineTotal: l.lineTotal })),
    createdAt: o.createdAt,
  };
}

export async function sendStore({ orders = [], subscribers = [] }) {
  const key = process.env.POLYSOCIAL_API_KEY;
  if (!key) return { skipped: true };
  const res = await fetch(`${platformUrl()}/api/truth/store`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ brand_id: brandId(), orders: orders.map(orderForPlatform), subscribers }),
    signal: AbortSignal.timeout(30000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export const syncOrder = (order) => sendStore({ orders: [order] });
export const syncSubscriber = (email, source) => sendStore({ subscribers: [{ email, source, createdAt: new Date().toISOString() }] });

let synced = false;
export async function syncAllOnce() {
  if (synced || !process.env.POLYSOCIAL_API_KEY) return { skipped: true };
  synced = true;
  try {
    const orders = (await repo.listOrders({ limit: 2000 })).reverse();
    const subscribers = await repo.listSubscribers({ limit: 5000 });
    let sent = 0;
    for (let i = 0; i < Math.max(orders.length, subscribers.length); i += 200) {
      await sendStore({ orders: orders.slice(i, i + 200), subscribers: subscribers.slice(i, i + 200) });
      sent += orders.slice(i, i + 200).length;
    }
    const pending = [...(await repo.listEvents({ limit: 100, status: "failed" })), ...(await repo.listEvents({ limit: 100, status: "stored" }))];
    const retried = pending.length ? await resend(pending) : { sent: 0 };
    return { orders: sent, subscribers: subscribers.length, events: retried.sent || 0 };
  } catch (err) {
    synced = false;
    throw err;
  }
}

export function __resetForTests() { synced = false; }
