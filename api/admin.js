// The orders admin at /admin. Every call needs "Authorization: Bearer <ADMIN_PASSWORD>".
// GET  /api/admin?view=orders | events | stats
// POST /api/admin {action: "status", id, status?, paymentStatus?}  -> update an order
// POST /api/admin {action: "resend"}                              -> retry unsent conversion events
import { timingSafeEqual, createHash } from "node:crypto";
import { repo, hasDatabase } from "../lib/db.js";
import { resend } from "../lib/conversions.js";
import { json, readJson, handle } from "../lib/http.js";

const STATUSES = new Set(["placed", "shipped", "delivered", "cancelled"]);
const PAYMENT_STATUSES = new Set(["paid", "pending", "refunded"]);
const digest = (s) => createHash("sha256").update(String(s)).digest();

function authorized(request) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return false;
  const given = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return timingSafeEqual(digest(given), digest(pw));
}

const guard = (fn) =>
  handle(async (request) => {
    if (!process.env.ADMIN_PASSWORD) return json({ error: "Set ADMIN_PASSWORD to use the admin." }, 503);
    if (!authorized(request)) return json({ error: "Wrong password." }, 401);
    return fn(request);
  });

export const GET = guard(async (request) => {
  const view = new URL(request.url).searchParams.get("view") || "orders";
  if (view === "orders") return json({ orders: await repo.listOrders({ limit: 200 }) });
  if (view === "events") return json({ events: await repo.listEvents({ limit: 100 }), endpoint: Boolean(process.env.POLYSOCIAL_CONVERSIONS_URL) });
  if (view === "stats") return json({ stats: await repo.stats(), database: hasDatabase() });
  return json({ error: "Unknown view." }, 400);
});

export const POST = guard(async (request) => {
  const b = await readJson(request, 4000);
  if (b.action === "status") {
    if (b.status && !STATUSES.has(b.status)) return json({ error: "Unknown status." }, 400);
    if (b.paymentStatus && !PAYMENT_STATUSES.has(b.paymentStatus)) return json({ error: "Unknown payment status." }, 400);
    const order = await repo.updateOrderStatus(String(b.id || ""), { status: b.status, paymentStatus: b.paymentStatus });
    return order ? json({ order }) : json({ error: "Order not found." }, 404);
  }
  if (b.action === "resend") {
    const pending = [...(await repo.listEvents({ limit: 100, status: "failed" })), ...(await repo.listEvents({ limit: 100, status: "stored" }))];
    const r = await resend(pending);
    if (r.skipped) return json({ error: "Set POLYSOCIAL_CONVERSIONS_URL first." }, 400);
    return json({ sent: r.sent, tried: pending.length });
  }
  return json({ error: "Unknown action." }, 400);
});
