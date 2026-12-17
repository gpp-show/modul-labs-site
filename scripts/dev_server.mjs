// Local stand-in for Vercel: serves the site and runs the functions in api/, so the forms and the admin page can be
// tried without deploying. Settings live in memory and nothing is emailed: messages are captured and listed at
// /__dev/sent (and printed here).
//   node scripts/dev_server.mjs [siteDir] [port]      (defaults: web, 5182; admin password "modul-dev")
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(process.argv[2] || new URL("../web", import.meta.url).pathname);
const port = Number(process.argv[3] || 5182);
process.env.MODUL_STORE = "memory";
process.env.ADMIN_PASSWORD ||= "modul-dev";
const sent = [];
globalThis.__modulMailer = { async sendMail(m) {
  sent.unshift({ at: new Date().toISOString(), ...m, attachments: (m.attachments || []).map((a) => ({ filename: a.filename, bytes: a.content?.length, cid: a.cid })) });
  console.log(`[mail] to ${[].concat(m.to).join(", ")}: ${m.subject}`);
  return { messageId: "dev" };
} };

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ttf": "font/ttf", ".glb": "model/gltf-binary", ".mp4": "video/mp4" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname === "/__dev/sent") { res.setHeader("Content-Type", "application/json"); return res.end(JSON.stringify(sent, null, 2)); }
    if (url.pathname.startsWith("/api/")) {
      const file = path.join(root, `${url.pathname.replace(/\/$/, "")}.js`);
      if (!file.startsWith(path.join(root, "api")) || url.pathname.includes("/_lib/") || !fs.existsSync(file)) { res.statusCode = 404; return res.end("{}"); }
      const { default: handler } = await import(pathToFileURL(file).href);
      return await handler(req, res);
    }
    let file = path.join(root, decodeURIComponent(url.pathname));
    if (!file.startsWith(root)) { res.statusCode = 403; return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file) && fs.existsSync(file + ".html")) file += ".html";   // clean URLs, as on Vercel
    if (!fs.existsSync(file) || file.includes(`${path.sep}api${path.sep}`)) { res.statusCode = 404; return res.end("Not found"); }
    res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream");
    res.setHeader("Cache-Control", "no-store");
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e); res.statusCode = 500; res.end(JSON.stringify({ error: String(e.message) }));
  }
}).listen(port, "127.0.0.1", () => console.log(`Modul dev server: http://localhost:${port}  (admin password: ${process.env.ADMIN_PASSWORD})`));
