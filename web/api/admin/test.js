// POST /api/admin/test { form }: sends a sample of that form's email to its saved recipients, so the admin can see
// it arrive (and what it looks like). Uses the saved settings, not unsaved changes on the page.
import { json, readJson, logSend } from "../_lib/http.js";
import { guard } from "../_lib/admin.js";
import { getSettings, FORMS } from "../_lib/settings.js";
import { sendMail, mailConfigured } from "../_lib/mail.js";
import { studioBody, fill, line } from "../_lib/forms.js";

export default async function handler(req, res) {
  if (!guard(req, res, ["POST"])) return;
  let b;
  try { b = await readJson(req, 4096); } catch { return json(res, 400, { error: "Something went wrong. Try again." }); }
  const kind = Object.hasOwn(FORMS, b.form) ? b.form : null;
  if (!kind) return json(res, 400, { error: "Pick a form to test." });
  if (!mailConfigured()) return json(res, 503, { error: "Sending isn't set up yet: add GMAIL_USER and GMAIL_APP_PASSWORD in the Vercel project (see the setup guide)." });

  const s = await getSettings(), f = s.forms[kind];
  const sample = { name: "Test Person", first: "Test", email: "test@example.com", date: "Saturday 20 March 2027", location: "Auckland" };
  const { text, html } = studioBody(`Test: ${FORMS[kind]}`, [["Name", sample.name], ["Email", sample.email], ["Event date", sample.date], ["Location", sample.location],
    ["Note", "This is a test from the Modul admin page. Real messages look like this, with the person's details."]]);
  try {
    await sendMail({ fromName: s.fromName, to: f.to, cc: f.cc, bcc: f.bcc, subject: `[Test] ${line(fill(f.subject, sample), 190)}`, text, html });
  } catch (e) {
    await logSend({ form: kind, name: "Test", email: "", ok: false, test: true, error: line(e.message, 200) });
    return json(res, 502, { error: `Gmail refused it: ${line(e.message, 200)}` });
  }
  await logSend({ form: kind, name: "Test", email: "", ok: true, test: true, to: f.to });
  return json(res, 200, { ok: true, to: [...f.to, ...f.cc, ...f.bcc] });
}
