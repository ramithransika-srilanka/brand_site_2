// POST /api/subscribe {email, source} -> adds the email to the newsletter list, and sends it
// to the brand's Ads Manager on the platform (lib/store-sync.js).
import { waitUntil } from "@vercel/functions";
import { repo } from "../lib/db.js";
import { syncSubscriber, syncAllOnce } from "../lib/store-sync.js";
import { normalizeEmail, cleanText } from "../lib/identity.js";
import { json, readJson, handle } from "../lib/http.js";

export const POST = handle(async (request) => {
  const body = await readJson(request, 2000);
  const email = normalizeEmail(body.email);
  if (!email) return json({ error: "Enter a valid email address." }, 400);
  const source = cleanText(body.source, 40) || "site";
  await repo.addSubscriber(email, source);
  waitUntil(syncSubscriber(email, source).then(() => syncAllOnce()).catch((err) => console.warn("subscriber sync failed", err.message)));
  return json({ ok: true });
});
