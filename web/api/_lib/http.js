// Small request/response helpers shared by the functions (plain Node, so they run the same on Vercel, in the tests
// and in the local dev server).
import { store } from "./store.js";

export function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

export class BadRequest extends Error {}

// Vercel hands over a parsed req.body for JSON; the dev server and tests may pass a stream or a string
export async function readJson(req, limit) {
  let body = req.body;
  if (body === undefined) {
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > limit) throw new BadRequest("too large"); chunks.push(c); }
    body = Buffer.concat(chunks).toString("utf8");
  }
  if (Buffer.isBuffer(body)) body = body.toString("utf8");
  if (typeof body === "string") {
    if (body.length > limit) throw new BadRequest("too large");
    try { body = body ? JSON.parse(body) : {}; } catch { throw new BadRequest("not JSON"); }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new BadRequest("not an object");
  return body;
}

export const clientIp = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";

// A request from another site's page (a browser always sends Origin on POST): refused
export function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === (req.headers["x-forwarded-host"] || req.headers.host); } catch { return false; }
}

// At most `max` hits per `seconds` for this key. If storage isn't reachable it lets the request through (the forms
// matter more than the limit).
export async function underLimit(key, max, seconds) {
  try {
    const n = await store.incr(`modul:rl:${key}`);
    if (n === 1) await store.expire(`modul:rl:${key}`, seconds);
    return n <= max;
  } catch { return true; }
}

// The last 100 sends (and failures), for the admin page. Kept short: names and emails only, no message text.
export async function logSend(entry) {
  try { await store.push("modul:log", { at: new Date().toISOString(), ...entry }, 100); } catch {}
}
