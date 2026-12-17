// POST /api/admin/login { password }: signs in for 12 hours. Five wrong tries from one place locks it for 15 minutes.
import { json, readJson, clientIp, sameOrigin, underLimit } from "../_lib/http.js";
import { adminConfigured, checkPassword, sessionCookie } from "../_lib/auth.js";

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return json(res, 405, { error: "Use POST." }); }
  if (!sameOrigin(req)) return json(res, 403, { error: "Not allowed." });
  if (!adminConfigured()) return json(res, 503, { error: "The admin password isn't set: add ADMIN_PASSWORD in the Vercel project's settings." });
  let b;
  try { b = await readJson(req, 4096); } catch { return json(res, 400, { error: "Something went wrong. Try again." }); }
  const ip = clientIp(req);
  if (!(await underLimit(`login:${ip}`, 5, 900))) return json(res, 429, { error: "Too many tries. Wait 15 minutes and try again." });
  if (!checkPassword(b.password)) return json(res, 401, { error: "That password isn't right." });
  res.setHeader("Set-Cookie", sessionCookie());
  return json(res, 200, { ok: true });
}
