// POST /api/admin/logout: signs out on this device.
import { json, sameOrigin } from "../_lib/http.js";
import { clearCookie } from "../_lib/auth.js";

export default function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return json(res, 405, { error: "Use POST." }); }
  if (!sameOrigin(req)) return json(res, 403, { error: "Not allowed." });
  res.setHeader("Set-Cookie", clearCookie());
  return json(res, 200, { ok: true });
}
