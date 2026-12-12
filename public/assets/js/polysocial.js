// Hooks for the Polysocial platform.
//
// 1. Identity: every browser gets a random visitor id (like Meta's _fbp), and a
//    Polysocial click id arriving as ?psclid=... (like fbclid) is kept for 28
//    days. Both are sent with browser events and with the order, so the
//    platform can tie a purchase to the visit it sent.
// 2. Events: track("AddToCart", {...}) sends browser events to /api/events,
//    which saves them and forwards them to the platform (lib/conversions.js).
// 3. Truth API: product pages have <div class="truth-slot" data-truth-sku="...">.
//    Set TRUTH.scriptUrl below (or window.SEVREN_TRUTH before this file loads)
//    once the platform's embed script is ready; it is then loaded and given
//    each slot. Until then the slots stay empty and hidden.

export const TRUTH = Object.assign(
  {
    scriptUrl: null, // e.g. "https://ramith.xyz/truth/embed.js"
    brandId: "sevren",
  },
  window.SEVREN_TRUTH || {}
);

const CLICK_TTL_MS = 28 * 24 * 60 * 60 * 1000;
const store = {
  get(k) {
    try { return localStorage.getItem(k); } catch { return null; }
  },
  set(k, v) {
    try { localStorage.setItem(k, v); } catch {}
  },
};

function randomId(prefix = "") {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return prefix + btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function visitorId() {
  let id = store.get("sv_vid");
  if (!id) {
    id = randomId("v_");
    store.set("sv_vid", id);
  }
  return id;
}

export function clickId() {
  const fromUrl = new URLSearchParams(location.search).get("psclid");
  if (fromUrl && /^[A-Za-z0-9._-]{4,128}$/.test(fromUrl)) {
    store.set("sv_psclid", JSON.stringify({ id: fromUrl, at: Date.now() }));
    return fromUrl;
  }
  try {
    const saved = JSON.parse(store.get("sv_psclid") || "null");
    if (saved && Date.now() - saved.at < CLICK_TTL_MS) return saved.id;
  } catch {}
  return null;
}

export function newEventId() {
  return randomId("e_");
}

export function track(eventName, customData = {}, eventId = newEventId()) {
  const body = JSON.stringify({
    event_name: eventName,
    event_id: eventId,
    custom_data: customData,
    visitorId: visitorId(),
    clickId: clickId(),
    url: location.href,
  });
  try {
    if (navigator.sendBeacon && navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }))) return eventId;
  } catch {}
  fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  return eventId;
}

export function mountTruth() {
  const slots = document.querySelectorAll("[data-truth-sku]");
  if (!slots.length || !TRUTH.scriptUrl) return;
  const s = document.createElement("script");
  s.src = TRUTH.scriptUrl;
  s.async = true;
  s.onload = () => {
    // Expected platform API; adjust to the real embed once it exists.
    const api = window.PolysocialTruth;
    if (api?.mount) slots.forEach((el) => api.mount(el, { brandId: TRUTH.brandId, sku: el.dataset.truthSku, visitorId: visitorId() }));
  };
  document.head.appendChild(s);
}

// Capture the click id on every page load.
clickId();
visitorId();
