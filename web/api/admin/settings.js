// GET /api/admin/settings: the current settings.  PUT /api/admin/settings { ...settings }: checks and saves them.
import { json, readJson } from "../_lib/http.js";
import { guard } from "../_lib/admin.js";
import { getSettings, saveSettings, FORMS } from "../_lib/settings.js";
import { StoreMissing } from "../_lib/store.js";

export default async function handler(req, res) {
  if (!guard(req, res, ["GET", "PUT"])) return;
  try {
    if (req.method === "GET") return json(res, 200, { settings: await getSettings(), forms: FORMS });
    let b;
    try { b = await readJson(req, 64 * 1024); } catch { return json(res, 400, { error: "Something went wrong. Try again." }); }
    const r = await saveSettings(b.settings);
    if (r.errors) return json(res, 400, { error: "Some of that needs fixing.", errors: r.errors });
    return json(res, 200, { ok: true, settings: r.settings });
  } catch (e) {
    if (e instanceof StoreMissing) return json(res, 503, { error: "Storage isn't connected yet, so settings can't be saved. Add Upstash for Redis to the Vercel project (see the setup guide)." });
    return json(res, 500, { error: "Couldn't reach the settings storage. Try again in a moment." });
  }
}
