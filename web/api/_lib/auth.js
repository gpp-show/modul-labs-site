// The admin page's sign-in: one password, set as ADMIN_PASSWORD in the Vercel project. Signing in sets a signed,
// HTTP-only cookie that lasts 12 hours. Changing ADMIN_PASSWORD (or SESSION_SECRET, if set) signs everyone out.
import crypto from "node:crypto";

const COOKIE = "modul_admin";
const HOURS = 12;

export const adminConfigured = () => Boolean(process.env.ADMIN_PASSWORD);
const key = () => crypto.createHash("sha256").update(`modul-admin-session:${process.env.SESSION_SECRET || ""}:${process.env.ADMIN_PASSWORD || ""}`).digest();
const sign = (v) => crypto.createHmac("sha256", key()).update(v).digest("base64url");
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };

export function checkPassword(given) {
  if (!adminConfigured()) return false;
  const h = (v) => crypto.createHash("sha256").update(String(v ?? "")).digest();
  return crypto.timingSafeEqual(h(given), h(process.env.ADMIN_PASSWORD));
}

// Secure cookies are fine on localhost in current browsers, so the local dev server works too
export function sessionCookie() {
  const exp = String(Date.now() + HOURS * 3600e3);
  return `${COOKIE}=${exp}.${sign(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${HOURS * 3600}`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function isAdmin(req) {
  if (!adminConfigured()) return false;
  const raw = String(req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  if (!raw) return false;
  const [exp, mac] = raw.slice(COOKIE.length + 1).split(".");
  return Boolean(exp && mac && Number(exp) > Date.now() && same(mac, sign(exp)));
}
