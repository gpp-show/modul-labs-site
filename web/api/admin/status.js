// GET /api/admin/status: whether this device is signed in, what's set up, and (signed in) the recent sends.
import { json } from "../_lib/http.js";
import { isAdmin, adminConfigured } from "../_lib/auth.js";
import { mailConfigured, senderAddress } from "../_lib/mail.js";
import { store, storeConfigured } from "../_lib/store.js";

export default async function handler(req, res) {
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return json(res, 405, { error: "Use GET." }); }
  const signedIn = isAdmin(req);
  const out = { signedIn, passwordSet: adminConfigured() };
  if (signedIn) {
    out.setup = { mail: mailConfigured(), sender: senderAddress(), storage: storeConfigured() };
    try { out.log = storeConfigured() ? await store.list("modul:log", 100) : []; } catch { out.log = []; out.logError = "Couldn't read the log."; }
  }
  return json(res, 200, out);
}
