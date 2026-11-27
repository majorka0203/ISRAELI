// K and Corp static server: security headers, HTTPS redirect behind a proxy, HTTP Range support.
//
// Local:       node server.mjs            -> http://localhost:3200
// Production:  run behind nginx / Caddy / a host that terminates HTTPS, with
//              TRUST_PROXY=1  (trust X-Forwarded-Proto, redirect http -> https)
//              HSTS=1         (tell browsers to always use HTTPS; enable only once HTTPS works)
//              SITE_HOST=example.com  (optional: redirect www / other hosts to the main domain)
//              SITE_URL=https://example.com  (real address: replaces https://DOMAIN in HTML, sitemap, robots, llms.txt)
import { createServer } from "node:http";
import { stat, createReadStream, readFileSync, readFile, appendFile } from "node:fs";
import { extname, join, normalize, dirname, sep, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { brotliCompressSync, gzipSync, constants as Z } from "node:zlib";

const root = dirname(fileURLToPath(import.meta.url));
// optional .env next to this file: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (dotfiles are never served)
try { process.loadEnvFile(join(root, ".env")); } catch {}
const port = Number(process.argv[2]) || Number(process.env.PORT) || 3200;
const TRUST_PROXY = process.env.TRUST_PROXY === "1";
const HSTS = process.env.HSTS === "1";
const SITE_HOST = process.env.SITE_HOST || "";
const SITE_URL = (process.env.SITE_URL || "").replace(/\/$/, "");
// text files where the https://DOMAIN placeholder is swapped for the real address
const TEMPLATED = new Set([".html", ".xml", ".txt", ".webmanifest"]);
// text files sent compressed (brotli or gzip) when the browser accepts it
const COMPRESSIBLE = new Set([".html", ".css", ".js", ".mjs", ".json", ".svg", ".xml", ".txt", ".webmanifest"]);
const packed = new Map(); // path|mtime|encoding -> Buffer
function encodingFor(req) {
  const ae = String(req.headers["accept-encoding"] || "");
  return /\bbr\b/.test(ae) ? "br" : /\bgzip\b/.test(ae) ? "gzip" : "";
}
function pack(key, buf, enc) {
  if (packed.has(key)) return packed.get(key);
  const out = enc === "br" ? brotliCompressSync(buf, { params: { [Z.BROTLI_PARAM_QUALITY]: 10 } }) : gzipSync(buf, { level: 9 });
  if (packed.size > 300) packed.clear();
  packed.set(key, out);
  return out;
}

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};
// never served even if requested directly
const BLOCKED = new Set(["server.mjs", "package.json", "package-lock.json"]);
// folders that are part of the project but not of the site
const BLOCKED_DIRS = ["_old", "tools", "node_modules"];

// Inline <script> blocks (the import map) are allowed by hash, so the CSP needs no 'unsafe-inline' for scripts.
function inlineScriptHashes() {
  const hashes = new Set();
  for (const f of ["index.html", "privacy.html", "404.html"]) {
    let html;
    try { html = readFileSync(join(root, f), "utf8"); } catch { continue; }
    for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (/type="application\/ld\+json"|type="text\/plain"/i.test(m[1])) continue;
      hashes.add(`'sha256-${createHash("sha256").update(m[2]).digest("base64")}'`);
    }
  }
  return [...hashes].join(" ");
}

const csp = [
  "default-src 'self'",
  `script-src 'self' ${inlineScriptHashes()}`.trim(),
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(HSTS ? ["upgrade-insecure-requests"] : []),
].join("; ");

const security = {
  "Content-Security-Policy": csp,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "X-Permitted-Cross-Domain-Policies": "none",
  ...(HSTS ? { "Strict-Transport-Security": "max-age=31536000; includeSubDomains" } : {}),
};

function send(res, code, headers = {}, body) {
  res.writeHead(code, { ...security, ...headers });
  res.end(body);
}
function notFound(res, head) {
  stat(join(root, "404.html"), (err, st) => {
    if (err) return send(res, 404, { "Content-Type": types[".txt"] }, "Not found");
    res.writeHead(404, { ...security, "Content-Type": types[".html"], "Content-Length": st.size, "Cache-Control": "no-cache" });
    if (head) return res.end();
    createReadStream(join(root, "404.html")).pipe(res);
  });
}

// ---------- Leads: the contact form posts JSON here, the server forwards it to Telegram ----------
const leadHits = new Map(); // ip -> recent request times, for a simple rate limit
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
function lead(req, res) {
  const json = (code, obj) => send(res, code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, JSON.stringify(obj));
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!/^application\/json\b/i.test(String(req.headers["content-type"] || ""))) return json(415, { ok: false });
  const ip = (TRUST_PROXY && String(req.headers["x-forwarded-for"] || "").split(",")[0].trim()) || req.socket.remoteAddress || "?";
  const now = Date.now(), recent = (leadHits.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  if (recent.length >= 5) return json(429, { ok: false, error: "rate" });
  recent.push(now); leadHits.set(ip, recent);
  if (leadHits.size > 5000) leadHits.clear();

  const chunks = []; let size = 0;
  req.on("data", (c) => { size += c.length; if (size > 4096) { json(413, { ok: false }); req.destroy(); } else chunks.push(c); });
  req.on("end", async () => {
    if (res.headersSent) return;
    let d;
    try { d = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return json(400, { ok: false }); }
    if (clean(d.website, 200)) return json(200, { ok: true });   // hidden honeypot field filled: a bot, pretend it worked
    const name = clean(d.name, 100), contact = clean(d.contact, 120), lang = clean(d.lang, 5), page = clean(d.page, 200);
    if (!name || !contact) return json(422, { ok: false, error: "fields" });
    // the form requires ticking "privacy policy + I am 18 or older"; refuse leads without it
    if (d.consent !== true) return json(422, { ok: false, error: "consent" });
    // plain text, no parse_mode: nothing the visitor types can format or inject into the message
    const text = `Новая заявка с сайта\n\nИмя: ${name}\nКонтакт: ${contact}\nЯзык: ${lang || "?"}\nСтраница: ${page || "/"}\nСогласие с политикой и 18+: да`;
    // if Telegram is not set up or fails, keep the lead in a local file so it is not lost
    const keep = (why) => appendFile(join(root, ".leads.jsonl"), JSON.stringify({ at: new Date().toISOString(), why, name, contact, lang, page }) + "\n", () => {});
    if (!token || !chat) { keep("not_configured"); console.warn("lead saved to .leads.jsonl: TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set"); return json(503, { ok: false, error: "not_configured" }); }
    try {
      const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) { keep(`telegram_${r.status}`); console.error("telegram", r.status, (await r.text().catch(() => "")).slice(0, 200)); return json(502, { ok: false, error: "telegram" }); }
      json(200, { ok: true });
    } catch (e) { keep("telegram_unreachable"); console.error("telegram", e.message); json(502, { ok: false, error: "telegram" }); }
  });
}

createServer((req, res) => {
  req.setTimeout(15000, () => req.destroy());

  if (req.url === "/api/lead") {
    if (req.method !== "POST") return send(res, 405, { Allow: "POST", "Content-Type": types[".txt"] }, "Method not allowed");
    return lead(req, res);
  }

  // behind a proxy: force HTTPS and the main host name
  if (TRUST_PROXY) {
    const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "");
    const target = SITE_HOST || host;
    if (proto === "http" || (SITE_HOST && host !== SITE_HOST)) {
      return send(res, 301, { Location: `https://${target}${req.url}` });
    }
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(res, 405, { Allow: "GET, HEAD", "Content-Type": types[".txt"] }, "Method not allowed");
  }
  const head = req.method === "HEAD";

  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname); }
  catch { return send(res, 400, { "Content-Type": types[".txt"] }, "Bad request"); }
  if (urlPath.includes("\0")) return send(res, 400, { "Content-Type": types[".txt"] }, "Bad request");
  // /ru/ was an old duplicate of the Russian home page, which lives at the root
  if (urlPath === "/ru" || urlPath === "/ru/" || urlPath === "/ru/index.html") return send(res, 302, { Location: "/" });
  // /en and /he without the trailing slash would 404, send them to the folder
  if (urlPath === "/en" || urlPath === "/he") return send(res, 302, { Location: urlPath + "/" });
  if (urlPath.endsWith("/")) urlPath += "index.html";

  const file = normalize(join(root, urlPath));
  const rel = file.slice(root.length + 1);
  // stay inside the site folder; no dotfiles, no server sources, no old version
  if (!file.startsWith(root + sep) || rel.split(sep).some((p) => p.startsWith(".")) || BLOCKED.has(basename(file)) || BLOCKED_DIRS.includes(rel.split(sep)[0])) {
    return notFound(res, head);
  }

  stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound(res, head);
    const ext = extname(file).toLowerCase();
    const type = types[ext];
    if (!type) return notFound(res, head);

    const headers = {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Last-Modified": st.mtime.toUTCString(),
      // HTML always fresh; assets cached for a day
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=86400",
    };

    if (COMPRESSIBLE.has(ext)) {
      const origin = SITE_URL || `${TRUST_PROXY ? "https" : "http"}://${req.headers.host || "localhost:" + port}`;
      return readFile(file, (e, raw) => {
        if (e) return notFound(res, head);
        let body = TEMPLATED.has(ext) ? Buffer.from(raw.toString("utf8").replaceAll("https://DOMAIN", origin)) : raw;
        const enc = body.length > 1024 ? encodingFor(req) : "";
        const extra = { "Accept-Ranges": "none", Vary: "Accept-Encoding" };
        if (enc) { body = pack(`${file}|${st.mtimeMs}|${origin}|${enc}`, body, enc); extra["Content-Encoding"] = enc; }
        res.writeHead(200, { ...security, ...headers, ...extra, "Content-Length": body.length });
        res.end(head ? undefined : body);
      });
    }

    const range = req.headers.range;
    const m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m && (m[1] || m[2])) {
      let start = m[1] ? parseInt(m[1], 10) : st.size - parseInt(m[2], 10);
      let end = m[1] && m[2] ? parseInt(m[2], 10) : st.size - 1;
      start = Math.max(0, start); end = Math.min(end, st.size - 1);
      if (start > end) return send(res, 416, { "Content-Range": `bytes */${st.size}` });
      res.writeHead(206, { ...security, ...headers, "Content-Range": `bytes ${start}-${end}/${st.size}`, "Content-Length": end - start + 1 });
      if (head) return res.end();
      return createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...security, ...headers, "Content-Length": st.size });
    if (head) return res.end();
    createReadStream(file).pipe(res);
  });
}).listen(port, () => console.log(`K and Corp → http://localhost:${port}`));
