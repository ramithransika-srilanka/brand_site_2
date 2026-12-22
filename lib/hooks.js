// What happens after an order is placed. This is the one place to add
// follow-ups: the Polysocial purchase report and the order's copy for the brand's
// Ads Manager are wired in; an order email or a WhatsApp confirmation through the
// platform can be added next to them.
import { purchaseEvent, report } from "./conversions.js";
import { syncCatalog } from "./truth.js";
import { syncOrder, syncAllOnce } from "./store-sync.js";

// The catalog is also pushed to the Truth API once per server instance, on the first order,
// so the platform has it after every deploy.
let catalogSynced = false;

export async function onOrderCompleted(order, ctx = {}) {
  const event = purchaseEvent(order, ctx);
  const result = await report(event, { source: "server", orderId: order.id });
  if (!catalogSynced && ctx.siteUrl) {
    catalogSynced = true;
    try { await syncCatalog(ctx.siteUrl); } catch (err) { catalogSynced = false; console.warn("catalog sync failed", err.message); }
  }
  let store;
  try { store = await syncOrder(order); } catch (err) { console.warn("order sync failed", err.message); }
  try { await syncAllOnce(); } catch (err) { console.warn("store sync failed", err.message); }
  return { eventId: event.event_id, conversion: result, store };
}
