// What happens after an order is placed. This is the one place to add
// follow-ups: the Polysocial purchase report is wired in; an order email or
// a WhatsApp confirmation through the platform can be added next to it.
import { purchaseEvent, report } from "./conversions.js";

export async function onOrderCompleted(order, ctx = {}) {
  const event = purchaseEvent(order, ctx);
  const result = await report(event, { source: "server", orderId: order.id });
  return { eventId: event.event_id, conversion: result };
}
