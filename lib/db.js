// Storage. With DATABASE_URL set (Neon Postgres, as on the Polysocial
// platform) everything is saved there; tables are created on first use.
// Without it, a local run keeps data in memory until the server stops.
// On Vercel a database is required, since each request may hit a new instance.
import { neon } from "@neondatabase/serverless";

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL;
export const hasDatabase = () => Boolean(url());

let _sql;
function sql() {
  if (!_sql) _sql = neon(url());
  return _sql;
}
// Tests swap in another Postgres client with the same tagged-template call.
export function __setSqlForTests(fn) {
  _sql = fn;
  schemaReady = undefined;
}

let schemaReady;
function ensureSchema() {
  if (!schemaReady) {
    const db = sql();
    schemaReady = (async () => {
      await db`CREATE TABLE IF NOT EXISTS customers (
        id bigserial PRIMARY KEY,
        email text UNIQUE NOT NULL,
        phone text,
        first_name text,
        last_name text,
        marketing_opt_in boolean NOT NULL DEFAULT false,
        visitor_id text,
        order_count integer NOT NULL DEFAULT 0,
        total_spent integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`;
      await db`CREATE TABLE IF NOT EXISTS orders (
        id text PRIMARY KEY,
        number text UNIQUE NOT NULL,
        access_key text NOT NULL,
        customer_id bigint REFERENCES customers(id),
        email text NOT NULL,
        phone text,
        status text NOT NULL DEFAULT 'placed',
        payment_method text NOT NULL,
        payment_status text NOT NULL,
        payment_reference text,
        payment_label text,
        currency text NOT NULL DEFAULT 'LKR',
        subtotal integer NOT NULL,
        discount integer NOT NULL DEFAULT 0,
        shipping integer NOT NULL DEFAULT 0,
        total integer NOT NULL,
        promo_code text,
        shipping_method text NOT NULL,
        shipping_address jsonb NOT NULL,
        items jsonb NOT NULL,
        visitor_id text,
        click_id text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`;
      await db`CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at DESC)`;
      await db`CREATE TABLE IF NOT EXISTS conversion_events (
        id bigserial PRIMARY KEY,
        event_id text NOT NULL,
        event_name text NOT NULL,
        source text NOT NULL,
        order_id text,
        payload jsonb NOT NULL,
        status text NOT NULL DEFAULT 'stored',
        attempts integer NOT NULL DEFAULT 0,
        last_error text,
        created_at timestamptz NOT NULL DEFAULT now(),
        sent_at timestamptz,
        UNIQUE (event_id, event_name, source)
      )`;
      await db`CREATE TABLE IF NOT EXISTS subscribers (
        email text PRIMARY KEY,
        source text,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
    })().catch((err) => {
      schemaReady = undefined;
      throw err;
    });
  }
  return schemaReady;
}

const orderFromRow = (r) =>
  r && {
    id: r.id,
    number: r.number,
    accessKey: r.access_key,
    customerId: r.customer_id == null ? null : Number(r.customer_id),
    email: r.email,
    phone: r.phone,
    status: r.status,
    paymentMethod: r.payment_method,
    paymentStatus: r.payment_status,
    paymentReference: r.payment_reference,
    paymentLabel: r.payment_label,
    currency: r.currency,
    subtotal: r.subtotal,
    discount: r.discount,
    shipping: r.shipping,
    total: r.total,
    promoCode: r.promo_code,
    shippingMethod: r.shipping_method,
    shippingAddress: r.shipping_address,
    items: r.items,
    visitorId: r.visitor_id,
    clickId: r.click_id,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  };

const neonRepo = {
  async upsertCustomer(c) {
    await ensureSchema();
    const [row] = await sql()`INSERT INTO customers (email, phone, first_name, last_name, marketing_opt_in, visitor_id)
      VALUES (${c.email}, ${c.phone}, ${c.firstName}, ${c.lastName}, ${c.marketingOptIn}, ${c.visitorId})
      ON CONFLICT (email) DO UPDATE SET phone = EXCLUDED.phone, first_name = EXCLUDED.first_name,
        last_name = EXCLUDED.last_name, marketing_opt_in = customers.marketing_opt_in OR EXCLUDED.marketing_opt_in,
        visitor_id = COALESCE(EXCLUDED.visitor_id, customers.visitor_id), updated_at = now()
      RETURNING id, order_count`;
    return { id: Number(row.id), orderCount: row.order_count };
  },
  async createOrder(o) {
    await ensureSchema();
    const db = sql();
    const [row] = await db`INSERT INTO orders (id, number, access_key, customer_id, email, phone, status, payment_method,
        payment_status, payment_reference, payment_label, currency, subtotal, discount, shipping, total, promo_code,
        shipping_method, shipping_address, items, visitor_id, click_id)
      VALUES (${o.id}, ${o.number}, ${o.accessKey}, ${o.customerId}, ${o.email}, ${o.phone}, ${o.status}, ${o.paymentMethod},
        ${o.paymentStatus}, ${o.paymentReference}, ${o.paymentLabel}, ${o.currency}, ${o.subtotal}, ${o.discount},
        ${o.shipping}, ${o.total}, ${o.promoCode}, ${o.shippingMethod}, ${JSON.stringify(o.shippingAddress)},
        ${JSON.stringify(o.items)}, ${o.visitorId}, ${o.clickId})
      RETURNING *`;
    await db`UPDATE customers SET order_count = order_count + 1, total_spent = total_spent + ${o.total}, updated_at = now()
      WHERE id = ${o.customerId}`;
    return orderFromRow(row);
  },
  async getOrder(id) {
    await ensureSchema();
    const [row] = await sql()`SELECT * FROM orders WHERE id = ${id}`;
    return orderFromRow(row) || null;
  },
  async listOrders({ limit = 100 } = {}) {
    await ensureSchema();
    const rows = await sql()`SELECT * FROM orders ORDER BY created_at DESC LIMIT ${limit}`;
    return rows.map(orderFromRow);
  },
  async updateOrderStatus(id, { status, paymentStatus }) {
    await ensureSchema();
    const [row] = await sql()`UPDATE orders SET status = COALESCE(${status ?? null}, status),
      payment_status = COALESCE(${paymentStatus ?? null}, payment_status), updated_at = now()
      WHERE id = ${id} RETURNING *`;
    return orderFromRow(row) || null;
  },
  async stats() {
    await ensureSchema();
    const [s] = await sql()`SELECT count(*)::int AS orders, COALESCE(sum(total) FILTER (WHERE status <> 'cancelled'), 0)::int AS revenue,
      (SELECT count(*)::int FROM customers) AS customers, (SELECT count(*)::int FROM subscribers) AS subscribers FROM orders`;
    return s;
  },
  async saveEvent(e) {
    await ensureSchema();
    const [row] = await sql()`INSERT INTO conversion_events (event_id, event_name, source, order_id, payload)
      VALUES (${e.eventId}, ${e.eventName}, ${e.source}, ${e.orderId ?? null}, ${JSON.stringify(e.payload)})
      ON CONFLICT (event_id, event_name, source) DO NOTHING RETURNING id`;
    return row ? Number(row.id) : null;
  },
  async markEvent(id, { ok, error }) {
    await ensureSchema();
    await sql()`UPDATE conversion_events SET attempts = attempts + 1, status = ${ok ? "sent" : "failed"},
      last_error = ${error ?? null}, sent_at = CASE WHEN ${ok} THEN now() ELSE sent_at END WHERE id = ${id}`;
  },
  async listEvents({ limit = 50, status } = {}) {
    await ensureSchema();
    const rows = status
      ? await sql()`SELECT * FROM conversion_events WHERE status = ${status} ORDER BY id DESC LIMIT ${limit}`
      : await sql()`SELECT * FROM conversion_events ORDER BY id DESC LIMIT ${limit}`;
    return rows.map((r) => ({ id: Number(r.id), eventId: r.event_id, eventName: r.event_name, source: r.source, orderId: r.order_id, payload: r.payload, status: r.status, attempts: r.attempts, lastError: r.last_error, createdAt: r.created_at, sentAt: r.sent_at }));
  },
  async addSubscriber(email, source) {
    await ensureSchema();
    await sql()`INSERT INTO subscribers (email, source) VALUES (${email}, ${source}) ON CONFLICT (email) DO NOTHING`;
  },
  async listSubscribers({ limit = 1000 } = {}) {
    await ensureSchema();
    const rows = await sql()`SELECT email, source, created_at FROM subscribers ORDER BY created_at LIMIT ${limit}`;
    return rows.map((r) => ({ email: r.email, source: r.source, createdAt: new Date(r.created_at).toISOString() }));
  },
};

// In-memory store for local runs without a database.
const mem = { customers: new Map(), orders: new Map(), events: [], subscribers: new Map(), nextCustomer: 1, nextEvent: 1 };
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
const memoryRepo = {
  async upsertCustomer(c) {
    const now = new Date().toISOString();
    let cur = mem.customers.get(c.email);
    if (!cur) {
      cur = { id: mem.nextCustomer++, orderCount: 0, totalSpent: 0, createdAt: now, marketingOptIn: false };
      mem.customers.set(c.email, cur);
    }
    Object.assign(cur, { ...c, marketingOptIn: cur.marketingOptIn || c.marketingOptIn, visitorId: c.visitorId || cur.visitorId, updatedAt: now });
    return { id: cur.id, orderCount: cur.orderCount };
  },
  async createOrder(o) {
    const now = new Date().toISOString();
    const order = { ...clone(o), createdAt: now, updatedAt: now };
    mem.orders.set(o.id, order);
    for (const c of mem.customers.values()) if (c.id === o.customerId) { c.orderCount++; c.totalSpent += o.total; }
    return clone(order);
  },
  async getOrder(id) {
    return clone(mem.orders.get(id)) || null;
  },
  async listOrders({ limit = 100 } = {}) {
    return clone([...mem.orders.values()].reverse().slice(0, limit));
  },
  async updateOrderStatus(id, { status, paymentStatus }) {
    const o = mem.orders.get(id);
    if (!o) return null;
    if (status) o.status = status;
    if (paymentStatus) o.paymentStatus = paymentStatus;
    o.updatedAt = new Date().toISOString();
    return clone(o);
  },
  async stats() {
    const orders = [...mem.orders.values()];
    return { orders: orders.length, revenue: orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0), customers: mem.customers.size, subscribers: mem.subscribers.size };
  },
  async saveEvent(e) {
    if (mem.events.some((x) => x.eventId === e.eventId && x.eventName === e.eventName && x.source === e.source)) return null;
    const id = mem.nextEvent++;
    mem.events.push({ id, ...clone(e), status: "stored", attempts: 0, lastError: null, createdAt: new Date().toISOString(), sentAt: null });
    if (mem.events.length > 1000) mem.events.shift();
    return id;
  },
  async markEvent(id, { ok, error }) {
    const e = mem.events.find((x) => x.id === id);
    if (!e) return;
    e.attempts++;
    e.status = ok ? "sent" : "failed";
    e.lastError = error ?? null;
    if (ok) e.sentAt = new Date().toISOString();
  },
  async listEvents({ limit = 50, status } = {}) {
    return clone(mem.events.filter((e) => !status || e.status === status).reverse().slice(0, limit));
  },
  async addSubscriber(email, source) {
    if (!mem.subscribers.has(email)) mem.subscribers.set(email, { source, createdAt: new Date().toISOString() });
  },
  async listSubscribers({ limit = 1000 } = {}) {
    return [...mem.subscribers].slice(0, limit).map(([email, s]) => ({ email, source: s.source, createdAt: s.createdAt }));
  },
};

export const repo = new Proxy({}, { get: (_, k) => (hasDatabase() ? neonRepo : memoryRepo)[k] });
