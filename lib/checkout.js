// Turns a checkout form into an order: validate, price, take the (mock)
// payment, save the customer and order, then run the order-completed hook.
import { quote, QuoteError, SHIPPING } from "./pricing.js";
import { charge, PaymentError } from "./payment.js";
import { normalizeEmail, normalizePhone, cleanText, randomId, orderNumber } from "./identity.js";
import { repo } from "./db.js";
import { onOrderCompleted } from "./hooks.js";

export const DISTRICTS = [
  "Colombo", "Gampaha", "Kalutara", "Kandy", "Matale", "Nuwara Eliya", "Galle", "Matara", "Hambantota",
  "Jaffna", "Kilinochchi", "Mannar", "Vavuniya", "Mullaitivu", "Batticaloa", "Ampara", "Trincomalee",
  "Kurunegala", "Puttalam", "Anuradhapura", "Polonnaruwa", "Badulla", "Monaragala", "Ratnapura", "Kegalle",
];
const EXPRESS_DISTRICTS = new Set(["Colombo", "Gampaha", "Kalutara"]);

export class CheckoutError extends Error {
  constructor(message, field) {
    super(message);
    this.field = field;
  }
}

function validateContact(body) {
  const c = body.customer || {};
  const a = body.address || {};
  const email = normalizeEmail(c.email);
  if (!email) throw new CheckoutError("Enter a valid email address.", "email");
  const phone = normalizePhone(c.phone);
  if (!phone) throw new CheckoutError("Enter a Sri Lankan mobile number, e.g. 077 123 4567.", "phone");
  const firstName = cleanText(c.firstName, 60);
  const lastName = cleanText(c.lastName, 60);
  if (!firstName) throw new CheckoutError("Enter your first name.", "firstName");
  if (!lastName) throw new CheckoutError("Enter your last name.", "lastName");
  const line1 = cleanText(a.line1, 120);
  if (!line1) throw new CheckoutError("Enter your street address.", "line1");
  const city = cleanText(a.city, 60);
  if (!city) throw new CheckoutError("Enter your city or town.", "city");
  const district = DISTRICTS.find((d) => d === a.district);
  if (!district) throw new CheckoutError("Choose your district.", "district");
  const postalCode = cleanText(a.postalCode, 10);
  if (postalCode && !/^\d{5}$/.test(postalCode)) throw new CheckoutError("Postal codes have 5 digits.", "postalCode");
  return {
    customer: { email, phone, firstName, lastName, marketingOptIn: Boolean(c.marketingOptIn) },
    address: { firstName, lastName, line1, line2: cleanText(a.line2, 120), city, district, postalCode, country: "Sri Lanka", phone },
  };
}

export function priceCart(body) {
  return quote({ items: body.items, promoCode: body.promoCode, shippingMethod: body.shippingMethod });
}

export async function placeOrder(body, ctx = {}) {
  // The browser sends a checkout id it made, so a double click can't make two
  // orders and the browser knows the event_id of the purchase in advance.
  const checkoutId = /^[A-Za-z0-9_-]{12,40}$/.test(body.checkoutId || "") ? body.checkoutId : null;
  const orderId = checkoutId ? `ord_${checkoutId}` : randomId("ord_");
  if (checkoutId) {
    const existing = await repo.getOrder(orderId);
    if (existing) return { order: existing, eventId: existing.id, repeated: true };
  }

  const { customer, address } = validateContact(body);
  const q = priceCart(body);
  if (q.promoError) throw new CheckoutError(q.promoError, "promoCode");
  if (q.shippingMethod === SHIPPING.express.id && !EXPRESS_DISTRICTS.has(address.district)) {
    throw new CheckoutError("Next-day delivery is only for Colombo, Gampaha and Kalutara.", "shippingMethod");
  }

  const payment = await charge({ method: body.payment?.method, card: body.payment?.card, amount: q.total });

  const visitorId = /^[A-Za-z0-9_-]{8,64}$/.test(body.visitorId || "") ? body.visitorId : null;
  const clickId = /^[A-Za-z0-9._-]{4,128}$/.test(body.clickId || "") ? body.clickId : null;
  const { id: customerId } = await repo.upsertCustomer({ ...customer, visitorId });

  const order = await repo.createOrder({
    id: orderId,
    number: orderNumber(),
    accessKey: randomId("", 18),
    customerId,
    email: customer.email,
    phone: customer.phone,
    status: "placed",
    paymentMethod: payment.method,
    paymentStatus: payment.status,
    paymentReference: payment.reference,
    paymentLabel: payment.label,
    currency: q.currency,
    subtotal: q.subtotal,
    discount: q.discount,
    shipping: q.shipping,
    total: q.total,
    promoCode: q.promo?.code || null,
    shippingMethod: q.shippingMethod,
    shippingAddress: address,
    items: q.lines,
    visitorId,
    clickId,
  });

  const hook = onOrderCompleted(order, ctx);
  return { order, eventId: order.id, hook };
}

export { QuoteError, PaymentError };

// What the shopper's browser may see about an order.
export function publicOrder(o) {
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    paymentLabel: o.paymentLabel,
    currency: o.currency,
    subtotal: o.subtotal,
    discount: o.discount,
    shipping: o.shipping,
    total: o.total,
    promoCode: o.promoCode,
    shippingMethod: o.shippingMethod,
    shippingLabel: SHIPPING[o.shippingMethod]?.label,
    shippingAddress: o.shippingAddress,
    email: o.email,
    items: o.items,
    createdAt: o.createdAt,
  };
}
