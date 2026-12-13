// What happens after an order is placed. This is the one place to add
// follow-ups: the Polysocial purchase report is wired in; an order email or
// a WhatsApp confirmation through the platform can be added next to it.
import { purchaseEvent, report } from "./conversions.js";
import { syncCatalog } from "./truth.js";

// The catalog is also pushed to the Truth API once per server instance, on the first order,
// so the platform has it even if nobody presses "Sync catalog" in /admin.
let catalogSynced = false;

export async function onOrderCompleted(order, ctx = {}) {
  const event = purchaseEvent(order, ctx);
  const result = await report(event, { source: "server", orderId: order.id });
  if (!catalogSynced && ctx.siteUrl) {
    catalogSynced = true;
    try { await syncCatalog(ctx.siteUrl); } catch (err) { catalogSynced = false; console.warn("catalog sync failed", err.message); }
  }
  return { eventId: event.event_id, conversion: result };
}
