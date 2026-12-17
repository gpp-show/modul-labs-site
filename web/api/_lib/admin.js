// Guards for the admin endpoints: signed in, and (for changes) sent by the admin page itself as JSON.
import { json, sameOrigin } from "./http.js";
import { isAdmin, adminConfigured } from "./auth.js";

export function guard(req, res, methods) {
  if (!methods.includes(req.method)) { res.setHeader("Allow", methods.join(", ")); json(res, 405, { error: "Not allowed." }); return false; }
  if (!adminConfigured()) { json(res, 503, { error: "The admin password isn't set: add ADMIN_PASSWORD in the Vercel project's settings." }); return false; }
  if (!isAdmin(req)) { json(res, 401, { error: "Signed out. Sign in again." }); return false; }
  if (req.method !== "GET") {
    const type = String(req.headers["content-type"] || "");
    if (!sameOrigin(req) || !type.startsWith("application/json")) { json(res, 403, { error: "Not allowed." }); return false; }
  }
  return true;
}
