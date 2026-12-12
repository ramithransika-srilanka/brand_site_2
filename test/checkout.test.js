// Run with `npm test`. Uses the in-memory store; set TEST_PG_URL to a local
// Postgres (e.g. postgres://postgres:pg@localhost/postgres) to run the same
// flow against the Postgres schema too (needs `npm i --no-save pg`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { quote } from "../lib/pricing.js";
import { normalizePhone } from "../lib/identity.js";
import { placeOrder } from "../lib/checkout.js";
import { repo, __setSqlForTests } from "../lib/db.js";

const form = (over = {}) => ({
  checkoutId: "test" + Math.random().toString(36).slice(2, 14),
  items: [{ slug: "sage-oxford-shirt", size: "L", qty: 1 }, { slug: "essential-tee", size: "M", qty: 2 }],
  shippingMethod: "standard",
  customer: { email: "Test@Example.com", phone: "0771234567", firstName: "Ama", lastName: "Silva" },
  address: { line1: "1 Temple Rd", city: "Kandy", district: "Kandy" },
  payment: { method: "card", card: { number: "4242 4242 4242 4242", expiry: "12/30", cvc: "123" } },
  visitorId: "v_abcdefgh12",
  clickId: "click_1",
  ...over,
});

test("pricing: sizes, free delivery over LKR 10,000 and promo codes", () => {
  const q = quote({ items: [{ slug: "everyday-chino", size: "32", qty: 1 }, { slug: "sage-oxford-shirt", size: "M", qty: 1 }] });
  assert.equal(q.subtotal, 15400);
  assert.equal(q.shipping, 0);
  assert.equal(q.lines[0].sku, "SV-CH01-32");
  const small = quote({ items: [{ slug: "essential-tee", size: "L", qty: 1 }], promoCode: "sevren10" });
  assert.equal(small.discount, 290);
  assert.equal(small.shipping, 450);
  assert.equal(small.total, 2900 - 290 + 450);
  assert.match(quote({ items: [{ slug: "essential-tee", size: "L", qty: 1 }], promoCode: "WELCOME1000" }).promoError, /12,000/);
  assert.throws(() => quote({ items: [{ slug: "nope", size: "M", qty: 1 }] }));
  assert.throws(() => quote({ items: [{ slug: "essential-tee", qty: 1 }] }), /size/);
  assert.throws(() => quote({ items: [{ slug: "everyday-chino", size: "M", qty: 1 }] }), /size/);
});

test("pricing: the same product in two sizes is two lines; a set takes two sizes", () => {
  const q = quote({ items: [{ slug: "essential-tee", size: "M", qty: 1 }, { slug: "essential-tee", size: "L", qty: 1 }, { slug: "essential-tee", size: "M", qty: 2 }] });
  assert.equal(q.lines.length, 2);
  assert.equal(q.lines.find((l) => l.size === "M").qty, 3);
  const set = quote({ items: [{ slug: "weekday-set", size: "L / 34", qty: 1 }] });
  assert.equal(set.lines[0].sku, "SV-SET01-L-34");
  assert.equal(set.total, 14900);
  assert.throws(() => quote({ items: [{ slug: "weekday-set", size: "L", qty: 1 }] }), /size/);
});

test("phone numbers become E.164 digits", () => {
  assert.equal(normalizePhone("077 123 4567"), "94771234567");
  assert.equal(normalizePhone("+94 77 123 4567"), "94771234567");
  assert.equal(normalizePhone("12345"), null);
});

async function flow() {
  const body = form();
  const { order, hook } = await placeOrder(body, {});
  await hook;
  assert.equal(order.total, 6900 + 2 * 2900);
  assert.equal(order.items[0].size, "L");
  assert.match(order.number, /^SV-/);
  assert.equal(order.email, "test@example.com");
  assert.equal(order.paymentStatus, "paid");
  assert.equal(order.paymentLabel, "Visa ending 4242");
  const again = await placeOrder(body, {});
  assert.equal(again.repeated, true, "same checkout id returns the same order");
  const events = await repo.listEvents({});
  const ev = events.find((e) => e.eventId === order.id);
  assert.equal(ev.eventName, "Purchase");
  assert.equal(ev.payload.custom_data.value, order.total);
  assert.equal(ev.payload.user_data.em.length, 64, "email is hashed");
  assert.equal(ev.payload.user_data.psclid, "click_1");
  await assert.rejects(placeOrder(form({ payment: { method: "card", card: { number: "4000000000000002", expiry: "12/30", cvc: "123" } } })), /declined/);
  await assert.rejects(placeOrder(form({ shippingMethod: "express" })), /Colombo/);
  const cod = await placeOrder(form({ payment: { method: "cod" } }), {});
  assert.equal(cod.order.paymentStatus, "pending");
  const updated = await repo.updateOrderStatus(order.id, { status: "shipped" });
  assert.equal(updated.status, "shipped");
  const stats = await repo.stats();
  assert.ok(stats.orders >= 2 && stats.customers >= 1);
}

test("checkout flow (memory store)", flow);

test("checkout flow (Postgres)", { skip: !process.env.TEST_PG_URL }, async () => {
  const { default: pg } = await import("pg");
  const pool = new pg.Pool({ connectionString: process.env.TEST_PG_URL });
  await pool.query("DROP TABLE IF EXISTS orders, conversion_events, subscribers, customers CASCADE");
  __setSqlForTests(async (strings, ...values) => {
    const text = strings.reduce((a, s, i) => a + "$" + i + s);
    return (await pool.query(text, values)).rows;
  });
  process.env.DATABASE_URL = process.env.TEST_PG_URL;
  try {
    await flow();
  } finally {
    delete process.env.DATABASE_URL;
    await pool.end();
  }
});
