// Shared by every page: header, footer, bag drawer, the bag itself, and helpers.
import { track } from "./polysocial.js";

export const BRAND = {
  name: "Sevren",
  email: "hello@sevren.lk",
  phone: "+94 11 258 4410",
  address: "18 Alfred House Gardens, Colombo 03, Sri Lanka",
  instagram: "#",
  freeShippingFrom: 10000,
};

export const lkr = (n) => "LKR " + Number(n || 0).toLocaleString("en-US");
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const $ = (sel, root = document) => root.querySelector(sel);

export async function api(path, body) {
  const res = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong."), { field: data.field, status: res.status });
  return data;
}

let catalogPromise;
function catalog() {
  catalogPromise ||= api("/api/products");
  return catalogPromise;
}
export const getProducts = () => catalog().then((d) => d.products);
export const getSizeGuides = () => catalog().then((d) => d.sizeGuides);

// The bag: [{slug, size, qty}] in localStorage. A line is one product in one size.
const BAG_KEY = "sv_bag";
const same = (a, slug, size) => a.slug === slug && a.size === size;
export const bag = {
  items() {
    try {
      const v = JSON.parse(localStorage.getItem(BAG_KEY) || "[]");
      return Array.isArray(v) ? v.filter((i) => i && i.slug && i.size && i.qty > 0) : [];
    } catch {
      return [];
    }
  },
  save(items) {
    localStorage.setItem(BAG_KEY, JSON.stringify(items));
    document.dispatchEvent(new CustomEvent("bag:change"));
  },
  add(slug, size, qty = 1) {
    const items = bag.items();
    const it = items.find((i) => same(i, slug, size));
    if (it) it.qty = Math.min(10, it.qty + qty);
    else items.push({ slug, size, qty: Math.min(10, qty) });
    bag.save(items);
  },
  set(slug, size, qty) {
    bag.save(bag.items().map((i) => (same(i, slug, size) ? { ...i, qty: Math.max(1, Math.min(10, qty)) } : i)));
  },
  remove(slug, size) {
    bag.save(bag.items().filter((i) => !same(i, slug, size)));
  },
  clear() {
    bag.save([]);
  },
  count() {
    return bag.items().reduce((s, i) => s + i.qty, 0);
  },
};

export const variantSku = (p, size) => [p.sku, ...String(size).split(" / ")].join("-");

export async function addToBag(slug, size, qty = 1) {
  bag.add(slug, size, qty);
  const p = (await getProducts()).find((x) => x.slug === slug);
  if (p) track("AddToCart", { content_ids: [variantSku(p, size)], content_name: p.name, value: p.price * qty, num_items: qty });
  openDrawer();
}

const ICONS = {
  bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};

const NAV = [
  ["/shop", "Shop all"],
  ["/shop?c=Shirts", "Shirts"],
  ["/shop?c=Trousers", "Trousers"],
  ["/about", "Our story"],
];

function renderChrome() {
  const here = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") + location.search || "/";
  const header = $("[data-header]");
  if (header) {
    header.outerHTML = `
      <div class="announce">Free delivery over ${lkr(BRAND.freeShippingFrom)}<span class="hide-xs"> · Free exchanges within 14 days · Cash on delivery</span></div>
      <header class="site-header">
        <div class="wrap site-header__inner">
          <button class="icon-btn menu-btn" data-menu aria-label="Open menu">${ICONS.menu}</button>
          <a class="logo" href="/" aria-label="Sevren home"><img src="/assets/brand/logo-horizontal.svg" alt="Sevren" width="260" height="50"></a>
          <nav class="nav" aria-label="Main">${NAV.map(([href, label]) => `<a href="${href}"${href === here ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>
          <div class="header-actions">
            <a class="icon-btn hide-sm" href="/help">Help</a>
            <button class="icon-btn" data-open-bag aria-label="Open bag">${ICONS.bag}<span class="bag-label">Bag</span><span class="bag-count" data-bag-count>0</span></button>
          </div>
        </div>
      </header>
      <nav class="mobile-nav" data-mobile-nav hidden aria-label="Mobile">
        <button class="icon-btn" data-menu-close aria-label="Close menu">${ICONS.close}</button>
        <a href="/">Home</a>${NAV.map(([href, label]) => `<a href="${href}">${label}</a>`).join("")}<a href="/help">Help</a>
      </nav>`;
  }
  const footer = $("[data-footer]");
  if (footer) {
    footer.outerHTML = `
      <footer class="site-footer">
        <div class="wrap">
          <div class="footer__grid">
            <div class="footer__brand">
              <img src="/assets/brand/logo-stacked-white.svg" alt="Sevren, Colombo" width="160" height="190">
              <p>Linen, cotton and easy tailoring, designed in Colombo for life in the heat.</p>
            </div>
            <div><h4>Shop</h4><ul>
              <li><a href="/shop">Shop all</a></li>
              <li><a href="/shop?c=Shirts">Shirts</a></li>
              <li><a href="/shop?c=Trousers">Trousers</a></li>
              <li><a href="/product?p=weekday-set">The Weekday Set</a></li>
            </ul></div>
            <div><h4>Help</h4><ul>
              <li><a href="/help#sizing">Size guide</a></li>
              <li><a href="/help#delivery">Delivery</a></li>
              <li><a href="/help#returns">Exchanges &amp; returns</a></li>
              <li><a href="/help#contact">Contact us</a></li>
            </ul></div>
            <div><h4>Studio</h4><ul>
              <li>${esc(BRAND.address)}</li>
              <li><a href="mailto:${BRAND.email}">${BRAND.email}</a></li>
              <li>${BRAND.phone}</li>
            </ul></div>
          </div>
          <div class="footer__base"><span>© ${new Date().getFullYear()} Sevren Clothing (Pvt) Ltd. All rights reserved.</span><span>Designed in Colombo · <a href="/about#credits">Photo credits</a></span></div>
        </div>
      </footer>`;
  }

  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="drawer-backdrop" data-close-bag hidden></div>
     <aside class="drawer" role="dialog" aria-modal="true" aria-label="Your bag" data-drawer hidden>
       <div class="drawer__head"><h2>Your bag</h2><button class="icon-btn" data-close-bag aria-label="Close bag">${ICONS.close}</button></div>
       <div class="drawer__ship" data-ship></div>
       <div class="drawer__body" data-bag-lines></div>
       <div class="drawer__foot" data-bag-foot></div>
     </aside>
     <div class="toast" role="status" data-toast></div>`
  );
}

export function toast(msg) {
  const t = $("[data-toast]");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2600);
}

export function qtyControl(value, attrs = "") {
  return `<div class="qty" ${attrs}><button type="button" data-step="-1" aria-label="Decrease">−</button><input type="number" min="1" max="10" value="${value}" aria-label="Quantity"><button type="button" data-step="1" aria-label="Increase">+</button></div>`;
}

// "M" -> "Size M"; "M / 32" -> "Shirt M · Waist 32"
export function sizeLabel(p, size) {
  const parts = String(size).split(" / ");
  return p.options.map((o, i) => `${o.name} ${parts[i] ?? ""}`).join(" · ");
}

async function renderBag() {
  const count = bag.count();
  document.querySelectorAll("[data-bag-count]").forEach((el) => (el.textContent = count));
  const linesEl = $("[data-bag-lines]");
  if (!linesEl) return;
  const items = bag.items();
  const foot = $("[data-bag-foot]");
  const ship = $("[data-ship]");
  if (!items.length) {
    linesEl.innerHTML = `<div class="empty"><p>Your bag is empty.</p><a class="btn" href="/shop">Shop the collection</a></div>`;
    foot.innerHTML = "";
    ship.hidden = true;
    return;
  }
  const products = await getProducts();
  const lines = items.map((i) => ({ ...i, p: products.find((p) => p.slug === i.slug) })).filter((l) => l.p);
  const subtotal = lines.reduce((s, l) => s + l.p.price * l.qty, 0);
  const left = BRAND.freeShippingFrom - subtotal;
  ship.hidden = false;
  ship.innerHTML = `${left > 0 ? `You're ${lkr(left)} away from free delivery.` : "You've unlocked free island-wide delivery."}<div class="meter"><span style="width:${Math.min(100, (subtotal / BRAND.freeShippingFrom) * 100)}%"></span></div>`;
  linesEl.innerHTML = lines
    .map(
      (l) => `<div class="line" data-slug="${l.p.slug}" data-size="${esc(l.size)}">
        <a href="/product?p=${l.p.slug}"><img src="${l.p.images.small}" alt="" width="76" height="95"></a>
        <div><a class="line__name" href="/product?p=${l.p.slug}">${esc(l.p.name)}</a><div class="line__meta">${esc(l.p.colour)} · ${esc(sizeLabel(l.p, l.size))}</div>
          <div class="line__controls">${qtyControl(l.qty)}<button class="remove" data-remove>Remove</button></div></div>
        <div class="line__price">${lkr(l.p.price * l.qty)}</div>
      </div>`
    )
    .join("");
  foot.innerHTML = `<div class="drawer__total"><span>Subtotal</span><span>${lkr(subtotal)}</span></div>
    <p class="muted">Delivery and promo codes are added at checkout.</p>
    <a class="btn btn--block" href="/checkout">Checkout</a>`;
}

export function openDrawer() {
  const d = $("[data-drawer]");
  const b = $(".drawer-backdrop");
  d.hidden = b.hidden = false;
  requestAnimationFrame(() => document.body.classList.add("drawer-open"));
  $("[data-close-bag]", d).focus();
}
function closeDrawer() {
  document.body.classList.remove("drawer-open");
  setTimeout(() => {
    if (!document.body.classList.contains("drawer-open")) $("[data-drawer]").hidden = $(".drawer-backdrop").hidden = true;
  }, 300);
}

function bindEvents() {
  document.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-open-bag]")) openDrawer();
    if (t.closest("[data-close-bag]")) closeDrawer();
    if (t.closest("[data-menu]")) $("[data-mobile-nav]").hidden = false;
    if (t.closest("[data-menu-close]")) $("[data-mobile-nav]").hidden = true;
    // Quick add from a product card: <button data-quick="slug" data-size="M">
    const quick = t.closest("[data-quick]");
    if (quick) addToBag(quick.dataset.quick, quick.dataset.size);
    const line = t.closest(".drawer .line");
    if (line) {
      const { slug, size } = line.dataset;
      const step = t.closest("[data-step]");
      const item = bag.items().find((i) => same(i, slug, size));
      if (step && item) bag.set(slug, size, item.qty + Number(step.dataset.step));
      if (t.closest("[data-remove]")) bag.remove(slug, size);
    }
  });
  document.addEventListener("change", (e) => {
    const line = e.target.closest(".drawer .line");
    if (line && e.target.matches("input")) bag.set(line.dataset.slug, line.dataset.size, Number(e.target.value) || 1);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDrawer();
  });
  document.addEventListener("bag:change", renderBag);
  window.addEventListener("storage", (e) => e.key === BAG_KEY && renderBag());

  // Newsletter forms
  document.querySelectorAll("[data-subscribe]").forEach((form) =>
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const note = form.parentElement.querySelector(".form-note");
      try {
        await api("/api/subscribe", { email: form.email.value, source: form.dataset.subscribe });
        form.reset();
        note.textContent = "You're on the list. Your 10% welcome code is SEVREN10.";
      } catch (err) {
        note.textContent = err.message;
      }
    })
  );
}

// Product card. Single-option products show size buttons on hover for a quick add.
export function productCard(p) {
  const quick =
    p.options.length === 1
      ? `<div class="card__quick" aria-label="Quick add, choose ${esc(p.options[0].name.toLowerCase())}">${p.options[0].values.map((v) => `<button type="button" data-quick="${p.slug}" data-size="${esc(v)}">${esc(v)}</button>`).join("")}</div>`
      : `<div class="card__quick"><a href="/product?p=${p.slug}">Choose sizes</a></div>`;
  return `<article class="card">
    <div class="card__img">
      <a href="/product?p=${p.slug}"><img src="${p.images.small}" srcset="${p.images.small} 600w, ${p.images.large} 1200w" sizes="(max-width: 820px) 50vw, 25vw" alt="${esc(p.name)} in ${esc(p.colour)}" loading="lazy" width="600" height="750"></a>
      ${p.compareAt ? `<span class="card__tag">Save ${lkr(p.compareAt - p.price)}</span>` : p.badge ? `<span class="card__tag">${esc(p.badge)}</span>` : ""}
      ${quick}
    </div>
    <div class="card__body">
      <a class="card__name" href="/product?p=${p.slug}">${esc(p.name)}</a>
      <span class="card__price">${p.compareAt ? `<s>${lkr(p.compareAt)}</s>` : ""}${lkr(p.price)}</span>
      <span class="card__size">${esc(p.colour)}</span>
    </div>
  </article>`;
}

renderChrome();
bindEvents();
renderBag();
