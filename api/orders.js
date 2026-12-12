// GET /api/orders?id=ord_...&key=... -> one order, for its confirmation page.
// The key is a random secret made with the order, so order ids can't be guessed.
import { timingSafeEqual } from "node:crypto";
import { repo } from "../lib/db.js";
import { publicOrder } from "../lib/checkout.js";
import { json, handle } from "../lib/http.js";

const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const GET = handle(async (request) => {
  const p = new URL(request.url).searchParams;
  const id = p.get("id") || "";
  const key = p.get("key") || "";
  const order = /^ord_[A-Za-z0-9_-]{6,48}$/.test(id) ? await repo.getOrder(id) : null;
  if (!order || !key || !same(order.accessKey, key)) return json({ error: "Order not found." }, 404);
  return json({ order: publicOrder(order) });
});
