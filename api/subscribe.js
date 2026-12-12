// POST /api/subscribe {email, source} -> adds the email to the newsletter list.
import { repo } from "../lib/db.js";
import { normalizeEmail, cleanText } from "../lib/identity.js";
import { json, readJson, handle } from "../lib/http.js";

export const POST = handle(async (request) => {
  const body = await readJson(request, 2000);
  const email = normalizeEmail(body.email);
  if (!email) return json({ error: "Enter a valid email address." }, 400);
  await repo.addSubscriber(email, cleanText(body.source, 40) || "site");
  return json({ ok: true });
});
