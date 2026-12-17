// Where the admin settings, the recent-sends log and the rate-limit counters live: Upstash Redis, over its REST API.
// Adding "Upstash for Redis" to the Vercel project (Storage tab / Marketplace) sets KV_REST_API_URL and
// KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN); either pair works.
//
// MODUL_STORE=memory keeps everything in this process instead: the tests and the local dev server use it, so they
// never read or write the real settings.

export class StoreMissing extends Error {
  constructor() { super("Storage isn't connected: add Upstash for Redis to the Vercel project."); this.code = "STORE_MISSING"; }
}

const memoryMode = () => process.env.MODUL_STORE === "memory";
const creds = () => ({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});
export const storeConfigured = () => memoryMode() || Boolean(creds().url && creds().token);

// ---------- in-memory stand-in (tests, local dev) ----------
const mem = new Map();          // key -> { v, exp }
const live = (k) => { const e = mem.get(k); if (e && e.exp && e.exp <= Date.now()) { mem.delete(k); return undefined; } return e; };
function memCmd([op, key, ...args]) {
  const e = live(key);
  switch (op) {
    case "GET": return e ? e.v : null;
    case "SET": { const ex = args.indexOf("EX"); mem.set(key, { v: String(args[0]), exp: ex >= 0 ? Date.now() + Number(args[ex + 1]) * 1000 : 0 }); return "OK"; }
    case "DEL": return mem.delete(key) ? 1 : 0;
    case "INCR": { const n = Number(e ? e.v : 0) + 1; mem.set(key, { v: String(n), exp: e ? e.exp : 0 }); return n; }
    case "EXPIRE": if (e) e.exp = Date.now() + Number(args[0]) * 1000; return e ? 1 : 0;
    case "LPUSH": { const list = e ? e.v : []; list.unshift(...args.map(String).reverse()); mem.set(key, { v: list, exp: e ? e.exp : 0 }); return list.length; }
    case "LTRIM": if (e) e.v = e.v.slice(Number(args[0]), Number(args[1]) + 1); return "OK";
    case "LRANGE": return e ? e.v.slice(Number(args[0]), Number(args[1]) === -1 ? undefined : Number(args[1]) + 1) : [];
    default: throw new Error(`memory store: ${op} not supported`);
  }
}
export const _resetMemoryStore = () => mem.clear();

// ---------- one Redis command ----------
export async function cmd(args) {
  if (memoryMode()) return memCmd(args);
  const { url, token } = creds();
  if (!url || !token) throw new StoreMissing();
  const r = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`storage error: ${j.error || r.status}`);
  return j.result;
}

export const store = {
  async getJson(key) { const v = await cmd(["GET", key]); return v == null ? null : JSON.parse(v); },
  setJson: (key, value) => cmd(["SET", key, JSON.stringify(value)]),
  incr: (key) => cmd(["INCR", key]),
  expire: (key, seconds) => cmd(["EXPIRE", key, String(seconds)]),
  async push(key, value, keep) { await cmd(["LPUSH", key, JSON.stringify(value)]); await cmd(["LTRIM", key, "0", String(keep - 1)]); },
  async list(key, n) { return ((await cmd(["LRANGE", key, "0", String(n - 1)])) || []).map((v) => JSON.parse(v)); },
};
