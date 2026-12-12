// POST /api/events {event_name, event_id, custom_data, visitorId, clickId, url}
// Browser events (like the Meta Pixel): ViewContent, AddToCart, InitiateCheckout
// and Purchase. They go to the same outbox as server events (lib/conversions.js);
// the browser Purchase carries the order id as event_id so the platform can drop
// it as a duplicate of the server's.
import { waitUntil } from "@vercel/functions";
import { BROWSER_EVENTS, report } from "../lib/conversions.js";
import { hashedUserData, randomId } from "../lib/identity.js";
import { json, readJson, clientIp, handle } from "../lib/http.js";

const ok = (s, re) => (typeof s === "string" && re.test(s) ? s : undefined);

export const POST = handle(async (request) => {
  const b = await readJson(request, 8000);
  if (!BROWSER_EVENTS.has(b.event_name)) return json({ error: "Unknown event." }, 400);
  const cd = b.custom_data && typeof b.custom_data === "object" ? b.custom_data : {};
  const event = {
    event_name: b.event_name,
    event_time: Math.floor(Date.now() / 1000),
    event_id: ok(b.event_id, /^[A-Za-z0-9_-]{6,64}$/) || randomId("evt_"),
    action_source: "website",
    event_source_url: typeof b.url === "string" ? b.url.slice(0, 300) : undefined,
    user_data: hashedUserData({
      visitorId: ok(b.visitorId, /^[A-Za-z0-9_-]{8,64}$/),
      clickId: ok(b.clickId, /^[A-Za-z0-9._-]{4,128}$/),
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent"),
    }),
    custom_data: {
      currency: "LKR",
      value: Number.isFinite(cd.value) ? cd.value : undefined,
      content_ids: Array.isArray(cd.content_ids) ? cd.content_ids.slice(0, 20).map(String) : undefined,
      num_items: Number.isFinite(cd.num_items) ? cd.num_items : undefined,
    },
  };
  waitUntil(report(event, { source: "browser" }));
  return json({ ok: true, event_id: event.event_id }, 202);
});
