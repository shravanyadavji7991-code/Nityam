/*
 * NITYAM MOCK API — a fake backend so the web app can be looked at without the real one.
 * No packages needed: plain Node.  Run:  node server.js   (port 4100, or PORT=...)
 *
 * Every file in ./routes exports an array of routes:
 *   { method: "GET", path: "/users/me/notices", handler: (ctx) => data }
 * - `path` may hold :params  ->  ctx.params.id
 * - ctx = { params, query, body, method, path }
 * - whatever the handler returns is sent as { success: true, message: "OK", data: <it> }
 * - return raw({ status, body }) (from ../lib) to send something else (e.g. paginated envelopes, errors)
 * The first route that matches wins. Anything not matched is logged as MISSING.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = Number(process.env.PORT) || 4100;
const PREFIX = "/api/v1";

const { RAW } = require("./lib");

// Load routes: core first, then the rest alphabetically.
const routeFiles = fs.readdirSync(path.join(__dirname, "routes")).filter((f) => f.endsWith(".js")).sort((a, b) => (a === "core.js" ? -1 : b === "core.js" ? 1 : a.localeCompare(b)));
const routes = [];
for (const f of routeFiles) {
  const list = require(path.join(__dirname, "routes", f));
  for (const r of list) {
    const keys = [];
    const re = new RegExp("^" + r.path.replace(/[.]/g, "\\.").replace(/:([A-Za-z_]+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "/?$");
    routes.push({ ...r, method: r.method.toUpperCase(), re, keys, file: f });
  }
}

// Public routes — everything else needs the mock session (cookie or Bearer token).
const PUBLIC = [/^\/auth\//, /^\/config$/, /^\/faqs$/, /^\/categories$/, /^\/tags$/];
const isAuthed = (req) => /(^|;\s*)mock_at=1/.test(req.headers.cookie || "") || /^Bearer mock-/.test(req.headers.authorization || "");

function send(res, req, status, body, headers = {}) {
  const origin = req.headers.origin || "http://localhost:3000";
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    Vary: "Origin",
    ...headers,
  });
  res.end(body === undefined ? "" : JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") return send(res, req, 204);
  let chunks = "";
  req.on("data", (c) => (chunks += c));
  req.on("end", async () => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (!url.pathname.startsWith(PREFIX)) return send(res, req, 404, { success: false, message: "Not found" });
    const p = url.pathname.slice(PREFIX.length) || "/";
    let body = {};
    try { body = chunks ? JSON.parse(chunks) : {}; } catch { body = {}; }
    const query = Object.fromEntries(url.searchParams.entries());

    const method = req.method.toUpperCase();
    let match = null;
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = r.re.exec(p);
      if (m) { match = { r, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) }; break; }
    }

    if (!match) {
      console.log(`\x1b[31mMISSING\x1b[0m ${method} ${p}`);
      return send(res, req, 404, { success: false, message: `Mock: no route for ${method} ${p}` });
    }
    if (!PUBLIC.some((rx) => rx.test(p)) && !isAuthed(req)) {
      console.log(`401     ${method} ${p}`);
      return send(res, req, 401, { success: false, message: "Not signed in" });
    }
    try {
      const out = await match.r.handler({ params: match.params, query, body, method, path: p, req });
      console.log(`200     ${method} ${p}`);
      if (out && out[RAW]) return send(res, req, out.status, out.body, out.headers);
      return send(res, req, 200, { success: true, message: "OK", data: out ?? null });
    } catch (e) {
      console.log(`\x1b[31m500\x1b[0m     ${method} ${p} — ${e.message}`);
      return send(res, req, 500, { success: false, message: e.message });
    }
  });
});

server.listen(PORT, () => {
  console.log(`Nityam mock API on http://localhost:${PORT}${PREFIX}  (${routes.length} routes from ${routeFiles.join(", ")})`);
  console.log("Login with ANY 10-digit number and ANY 4-digit PIN.");
});
