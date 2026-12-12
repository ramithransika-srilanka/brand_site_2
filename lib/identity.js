// Customer identity: cleaning up what shoppers type, and the hashed form that
// is shared with the Polysocial platform (like Meta's Conversions API, raw
// email and phone never leave this site; only their SHA-256 hashes do).
import { createHash, randomBytes } from "node:crypto";

export const sha256 = (s) => createHash("sha256").update(String(s)).digest("hex");

export function normalizeEmail(input) {
  const email = String(input || "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254 ? email : null;
}

// Sri Lankan numbers to E.164 digits without "+": 0771234567 / +94 77 123 4567 -> 94771234567.
export function normalizePhone(input) {
  let d = String(input || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0") && d.length === 10) d = "94" + d.slice(1);
  if (d.length === 9 && /^[1-9]/.test(d)) d = "94" + d;
  return /^94\d{9}$/.test(d) ? d : null;
}

export function cleanText(input, max = 120) {
  return String(input ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
}

export function randomId(prefix, bytes = 9) {
  return `${prefix}${randomBytes(bytes).toString("base64url")}`;
}

// A short, readable order number such as SV-24817-K3Q.
export function orderNumber() {
  const n = String(Math.floor(10000 + Math.random() * 90000));
  const s = randomBytes(3).toString("base64url").toUpperCase().replace(/[^A-Z0-9]/g, "X");
  return `SV-${n}-${s}`;
}

// What the platform receives about a customer. Mirrors Meta CAPI user_data.
export function hashedUserData({ email, phone, firstName, lastName, city, postalCode, visitorId, clickId, ip, userAgent }) {
  const h = (v) => (v ? sha256(String(v).trim().toLowerCase()) : undefined);
  return {
    em: h(email),
    ph: h(phone),
    fn: h(firstName),
    ln: h(lastName),
    ct: h(city && city.replace(/\s+/g, "")),
    zp: h(postalCode),
    country: h("lk"),
    external_id: h(visitorId),
    psclid: clickId || undefined, // Polysocial click id, sent as is (like fbc)
    client_ip_address: ip || undefined,
    client_user_agent: userAgent || undefined,
  };
}
