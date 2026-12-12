import { api, bag, lkr, esc, $ } from "./app.js";
import { track, visitorId, clickId, newEventId } from "./polysocial.js";

const DISTRICTS = ["Colombo", "Gampaha", "Kalutara", "Kandy", "Matale", "Nuwara Eliya", "Galle", "Matara", "Hambantota", "Jaffna", "Kilinochchi", "Mannar", "Vavuniya", "Mullaitivu", "Batticaloa", "Ampara", "Trincomalee", "Kurunegala", "Puttalam", "Anuradhapura", "Polonnaruwa", "Badulla", "Monaragala", "Ratnapura", "Kegalle"];
const EXPRESS = new Set(["Colombo", "Gampaha", "Kalutara"]);

const form = $("[data-form]");
const state = { promoCode: sessionStorage.getItem("sv_promo") || "", quote: null };
// One id per checkout attempt: it becomes the order id and the purchase event_id,
// and stops a double click from placing two orders.
const checkoutId = sessionStorage.getItem("sv_checkout") || newEventId().replace(/^e_/, "c");
sessionStorage.setItem("sv_checkout", checkoutId);

form.district.insertAdjacentHTML("beforeend", DISTRICTS.map((d) => `<option>${d}</option>`).join(""));

// Remember what the shopper typed if they leave and come back.
const SAVED = "sv_checkout_form";
try {
  const saved = JSON.parse(localStorage.getItem(SAVED) || "{}");
  for (const [k, v] of Object.entries(saved)) if (form[k] && form[k].type !== "radio") form[k].type === "checkbox" ? (form[k].checked = v) : (form[k].value = v);
} catch {}
const remember = () => {
  const keep = ["email", "phone", "firstName", "lastName", "line1", "line2", "city", "district", "postalCode"];
  localStorage.setItem(SAVED, JSON.stringify(Object.fromEntries(keep.map((k) => [k, form[k].value]))));
};

const shippingMethod = () => form.shippingMethod.value;
const payMethod = () => form.payMethod.value;

function syncExpress() {
  const express = form.querySelector('input[value="express"]');
  const allowed = EXPRESS.has(form.district.value) || !form.district.value;
  express.disabled = !allowed;
  if (!allowed && express.checked) form.querySelector('input[value="standard"]').checked = true;
}

async function refresh() {
  const items = bag.items();
  if (!items.length) {
    $("[data-checkout]").hidden = true;
    $("[data-empty]").hidden = false;
    return;
  }
  $("[data-checkout]").hidden = false;
  try {
    const { quote } = await api("/api/checkout", { action: "quote", items, promoCode: state.promoCode, shippingMethod: shippingMethod() });
    state.quote = quote;
    render(quote);
  } catch (err) {
    $("[data-totals]").innerHTML = `<p class="promo-msg err">${esc(err.message)}</p>`;
  }
}

function render(q) {
  $("[data-lines]").innerHTML = q.lines
    .map((l) => `<div class="line" style="grid-template-columns:64px 1fr auto"><img src="/assets/img/products/${l.image}-600.webp" alt="" width="64" height="80"><div><div class="line__name">${esc(l.name)}</div><div class="line__meta">${esc(l.colour)} · ${esc(l.size)} · Qty ${l.qty}</div></div><div class="line__price">${lkr(l.lineTotal)}</div></div>`)
    .join("");
  const msg = $("[data-promo-msg]");
  if (q.promo) { msg.className = "promo-msg"; msg.textContent = `${q.promo.code} applied: ${q.promo.label}.`; form.ownerDocument.getElementById("promo").value = q.promo.code; }
  else if (q.promoError) { msg.className = "promo-msg err"; msg.textContent = q.promoError; }
  else msg.textContent = "Try SEVREN10 for 10% off.";
  $("[data-std-price]").textContent = q.subtotal - q.discount >= q.freeShippingFrom ? "Free" : "LKR 450";
  $("[data-totals]").innerHTML = `
    <div><span>Subtotal</span><span>${lkr(q.subtotal)}</span></div>
    ${q.discount ? `<div><span>Discount (${esc(q.promo.code)})</span><span>−${lkr(q.discount)}</span></div>` : ""}
    <div><span>Delivery</span><span>${q.shipping ? lkr(q.shipping) : "Free"}</span></div>
    <div class="grand"><span>Total</span><span>${lkr(q.total)}</span></div>`;
  $("[data-submit]").textContent = payMethod() === "card" ? `Pay ${lkr(q.total)}` : `Place order · ${lkr(q.total)}`;
}

function clearErrors() {
  form.querySelectorAll(".field.invalid").forEach((f) => f.classList.remove("invalid"));
  form.querySelectorAll(".field-error").forEach((e) => (e.textContent = ""));
  $("[data-form-error]").hidden = true;
}

function showError(message, field) {
  const input = field && form.querySelector(`[name="${field}"]`);
  const fieldEl = input?.closest(".field");
  if (fieldEl) {
    fieldEl.classList.add("invalid");
    fieldEl.querySelector(".field-error").textContent = message;
    input.focus();
  } else if (field && form.querySelector(`[data-error-for="${field}"]`)) {
    form.querySelector(`[data-error-for="${field}"]`).textContent = message;
  } else {
    const box = $("[data-form-error]");
    box.textContent = message;
    box.hidden = false;
  }
}

// Card field formatting
form.cardNumber.addEventListener("input", (e) => {
  const d = e.target.value.replace(/\D/g, "").slice(0, 19);
  e.target.value = d.replace(/(.{4})/g, "$1 ").trim();
});
form.cardExpiry.addEventListener("input", (e) => {
  const d = e.target.value.replace(/\D/g, "").slice(0, 4);
  e.target.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
});

form.addEventListener("change", (e) => {
  if (e.target.name === "district") syncExpress();
  if (["shippingMethod", "district"].includes(e.target.name)) refresh();
  if (e.target.name === "payMethod") {
    $("[data-card-fields]").hidden = payMethod() !== "card";
    if (state.quote) render(state.quote);
  }
  remember();
});

$("[data-promo]").addEventListener("submit", (e) => {
  e.preventDefault();
  state.promoCode = e.target.promo.value.trim();
  sessionStorage.setItem("sv_promo", state.promoCode);
  refresh();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearErrors();
  for (const name of ["email", "phone", "firstName", "lastName", "line1", "city", "district"]) {
    if (!form[name].value.trim()) return showError("This field is required.", name);
  }
  if (payMethod() === "card") {
    for (const name of ["cardNumber", "cardExpiry", "cardCvc"]) if (!form[name].value.trim()) return showError("This field is required.", name);
  }
  const btn = $("[data-submit]");
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = payMethod() === "card" ? "Processing payment…" : "Placing order…";
  try {
    const { order, eventId } = await api("/api/checkout", {
      action: "place",
      checkoutId,
      items: bag.items(),
      promoCode: state.quote?.promo ? state.promoCode : "",
      shippingMethod: shippingMethod(),
      customer: { email: form.email.value, phone: form.phone.value, firstName: form.firstName.value, lastName: form.lastName.value, marketingOptIn: form.marketingOptIn.checked },
      address: { line1: form.line1.value, line2: form.line2.value, city: form.city.value, district: form.district.value, postalCode: form.postalCode.value },
      payment: { method: payMethod(), card: payMethod() === "card" ? { number: form.cardNumber.value, expiry: form.cardExpiry.value, cvc: form.cardCvc.value } : undefined },
      visitorId: visitorId(),
      clickId: clickId(),
      eventSourceUrl: location.href,
    });
    // Browser copy of the purchase, same event_id as the server's so it is de-duplicated.
    track("Purchase", { value: order.total, content_ids: order.items.map((i) => i.sku), num_items: order.items.reduce((s, i) => s + i.qty, 0) }, eventId);
    bag.clear();
    sessionStorage.removeItem("sv_checkout");
    sessionStorage.removeItem("sv_promo");
    location.href = `/order?id=${encodeURIComponent(order.id)}&key=${encodeURIComponent(order.accessKey)}`;
  } catch (err) {
    btn.disabled = false;
    btn.textContent = label;
    showError(err.message, err.field);
  }
});

syncExpress();
$("[data-card-fields]").hidden = payMethod() !== "card";
await refresh();
if (bag.items().length && state.quote) track("InitiateCheckout", { value: state.quote.total, content_ids: state.quote.lines.map((l) => l.sku), num_items: state.quote.itemCount });
document.addEventListener("bag:change", refresh);
