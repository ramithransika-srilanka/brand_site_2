import { getProducts, getSizeGuides, productCard, addToBag, qtyControl, lkr, esc, $ } from "./app.js";
import { track, mountTruth } from "./polysocial.js";

const slug = new URLSearchParams(location.search).get("p");
const [products, guides] = await Promise.all([getProducts(), getSizeGuides()]);
const p = products.find((x) => x.slug === slug);

function guideTable(g) {
  return `<h4>${esc(g.title)}</h4><table class="size-table"><thead><tr>${g.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${g.rows
    .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
    .join("")}</tbody></table><p class="muted small">${esc(g.note)}</p>`;
}

if (!p) {
  document.title = "Not found · Sevren";
  $("[data-pdp]").innerHTML = `<div class="empty" style="padding:120px 0"><h1>We couldn't find that piece.</h1><a class="btn" href="/shop">Back to the shop</a></div>`;
} else {
  document.title = `${p.name} · Sevren`;
  document.querySelector('meta[name="description"]').content = p.tagline;
  $("[data-crumb]").textContent = p.name;
  const isSet = p.options.length > 1;
  const guideKeys = isSet ? ["tops", "waist"] : [p.sizeGuide];
  $("[data-pdp]").innerHTML = `
    <div class="pdp">
      <div class="pdp__img"><img src="${p.images.large}" alt="${esc(p.name)} in ${esc(p.colour)}" width="1200" height="1500"></div>
      <div class="pdp__info">
        <p class="eyebrow">${esc(p.category)}${p.badge ? ` · ${esc(p.badge)}` : ""}</p>
        <h1>${esc(p.name)}</h1>
        <div class="pdp__price">${lkr(p.price)}${p.compareAt ? ` <s>${lkr(p.compareAt)}</s> <span class="save">Save ${lkr(p.compareAt - p.price)}</span>` : ""}</div>
        <p class="pdp__tagline">${esc(p.tagline)}</p>
        <p class="pdp__colour"><span>Colour</span> ${esc(p.colour)}</p>
        ${p.options
          .map(
            (o, i) => `<fieldset class="sizes" data-option="${i}">
              <legend><span>${esc(o.name)}</span>${i === 0 ? `<button type="button" class="link-btn" data-guide>Size guide</button>` : ""}</legend>
              <div class="sizes__row">${o.values.map((v) => `<label><input type="radio" name="opt${i}" value="${esc(v)}"><span>${esc(v)}</span></label>`).join("")}</div>
            </fieldset>`
          )
          .join("")}
        <p class="field-error" data-size-error></p>
        <div class="qty-row"><span class="qty-row__label">Quantity</span>${qtyControl(1, "data-pdp-qty")}</div>
        <!-- Polysocial Truth API: "Check the truth" and the private trust chat, before checkout (assets/js/polysocial.js). -->
        <div class="truth-slot" data-truth-sku="${esc(p.sku)}"></div>
        <button class="btn btn--block buy-btn" data-pdp-add>Add to bag · ${lkr(p.price)}</button>
        <p class="delivery-note">Delivered in 2–4 working days island-wide, next day in Colombo. Free exchanges within 14 days.</p>
        <ul class="perks">${p.details.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
        <div class="accordion">
          <details open><summary>Description</summary><div class="acc-body"><p>${esc(p.description)}</p></div></details>
          <details><summary>Fabric &amp; fit</summary><div class="acc-body"><dl class="specs"><div><dt>Fabric</dt><dd>${esc(p.fabric)}</dd></div><div><dt>Fit</dt><dd>${esc(p.fit)}</dd></div><div><dt>Care</dt><dd>${esc(p.care)}</dd></div></dl></div></details>
          <details data-guide-panel><summary>Size guide</summary><div class="acc-body">${guideKeys.map((k) => guideTable(guides[k])).join("")}</div></details>
          <details><summary>Delivery &amp; exchanges</summary><div class="acc-body"><p>Standard delivery is LKR 450, free on orders over LKR 10,000. Exchange or return unworn pieces with their tags within 14 days. <a class="link" href="/help#returns">More</a></p></div></details>
        </div>
      </div>
    </div>`;

  const qtyEl = $("[data-pdp-qty]");
  const input = qtyEl.querySelector("input");
  const btn = $("[data-pdp-add]");
  const err = $("[data-size-error]");
  const sync = () => {
    input.value = Math.max(1, Math.min(10, Number(input.value) || 1));
    btn.textContent = `Add to bag · ${lkr(p.price * Number(input.value))}`;
  };
  qtyEl.addEventListener("click", (e) => {
    const s = e.target.closest("[data-step]");
    if (s) { input.value = Number(input.value) + Number(s.dataset.step); sync(); }
  });
  input.addEventListener("change", sync);
  document.addEventListener("change", (e) => { if (e.target.name?.startsWith("opt")) err.textContent = ""; });
  $("[data-guide]").addEventListener("click", () => {
    const panel = $("[data-guide-panel]");
    panel.open = true;
    panel.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  btn.addEventListener("click", () => {
    const picked = p.options.map((o, i) => document.querySelector(`input[name="opt${i}"]:checked`)?.value);
    const missing = p.options.find((o, i) => !picked[i]);
    if (missing) {
      err.textContent = `Choose a ${missing.name.toLowerCase()} size.`;
      return;
    }
    addToBag(p.slug, picked.join(" / "), Number(input.value));
  });

  const related = products.filter((x) => x.slug !== p.slug && x.category !== "Sets").sort((a, b) => (a.category === p.category ? -1 : 0) - (b.category === p.category ? -1 : 0)).slice(0, 4);
  $("[data-related-grid]").innerHTML = related.map((r) => productCard(r)).join("");
  $("[data-related]").hidden = false;

  track("ViewContent", { content_ids: [p.sku], content_name: p.name, content_category: p.category, value: p.price });
  mountTruth({ name: p.name, price: p.price, currency: "LKR", category: p.category });
}
