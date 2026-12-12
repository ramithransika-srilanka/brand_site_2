// Local preview on http://localhost:3000: serves public/ with clean URLs (like
// Vercel's cleanUrls) and the functions in api/. Reads .env.local if present.
// Without DATABASE_URL, orders are kept in memory until the server stops.
// Run with `npm run dev`. Vercel doesn't use this file.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const PORT = Number(process.env.PORT) || 3000;
const ROOT = join(process.cwd(), "public");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json", ".txt": "text/plain", ".ico": "image/x-icon",
};
const API = new Set(["products", "checkout", "orders", "subscribe", "events", "admin"]);

async function isFile(p) {
  try { return (await stat(p)).isFile(); } catch { return false; }
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const apiName = url.pathname.match(/^\/api\/([a-z]+)$/)?.[1];
  if (apiName && API.has(apiName)) {
    const mod = await import(`./api/${apiName}.js`);
    const handler = mod[req.method];
    if (!handler) return res.writeHead(405).end();
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const request = new Request(url, {
      method: req.method,
      headers: Object.entries(req.headers).filter(([, v]) => typeof v === "string"),
      body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks),
    });
    const response = await handler(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    return res.end(Buffer.from(await response.arrayBuffer()));
  }

  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  if (path.endsWith(".html")) return res.writeHead(308, { Location: path.slice(0, -5) + url.search }).end();
  let file = join(ROOT, path);
  if (!file.startsWith(ROOT)) return res.writeHead(403).end();
  if (path === "/" || path === "") file = join(ROOT, "index.html");
  else if (!(await isFile(file)) && (await isFile(file + ".html"))) file += ".html";
  if (!(await isFile(file))) {
    res.writeHead(404, { "Content-Type": TYPES[".html"] });
    return res.end(await readFile(join(ROOT, "404.html")));
  }
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
  res.end(await readFile(file));
}).listen(PORT, () => console.log(`Sevren on http://localhost:${PORT}`));
