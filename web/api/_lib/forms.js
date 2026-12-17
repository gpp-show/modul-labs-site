// What both forms share: checking what was sent, keeping bots out, the email to the studio, the optional
// auto-reply, and logging the result for the admin page.
import { json, readJson, BadRequest, clientIp, sameOrigin, underLimit, logSend } from "./http.js";
import { getSettings, EMAIL_RE } from "./settings.js";
import { sendMail, mailConfigured } from "./mail.js";

export const FAIL = "We couldn't send that just now. Please try again, or email us at info@modul-labs.com.";

export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const line = (v, max) => String(v ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
export const block = (v, max) => String(v ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);

// "2027-03-14" -> "Sunday 14 March 2027"; anything else as given
export function niceDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
  if (!m) return v || "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCMonth() !== +m[2] - 1) return v;               // not a real date
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// The auto-reply goes to whatever address was typed in, so it carries nothing a stranger wrote except a first name,
// cleaned to letters (no links): it can't be used to send someone else a message.
export function safeFirstName(name) {
  const first = String(name || "").trim().split(/\s+/)[0] || "";
  return /^[\p{L}][\p{L}'’-]{0,29}$/u.test(first) ? first : "there";
}

export const fill = (tpl, f) => tpl.replace(/\{(name|first|email|date|location)\}/g, (_, k) => f[k] ?? "");

// the studio's copy: a table of what was sent, as HTML and plain text
export function studioBody(title, rows, extraHtml = "") {
  const shown = rows.filter(([, v]) => v);
  const text = `${title}\n\n${shown.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nReply to this email to answer them directly.`;
  const html = `<div style="font:15px/1.5 -apple-system,Helvetica,Arial,sans-serif;color:#111">
<p style="font-size:18px;margin:0 0 16px"><b>${esc(title)}</b></p>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse">${shown.map(([k, v]) => `
<tr><td style="padding:6px 18px 6px 0;color:#777;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(v)}</td></tr>`).join("")}
</table>${extraHtml}
<p style="margin-top:22px;color:#777;font-size:13px">Reply to this email to answer them directly.</p></div>`;
  return { text, html };
}

/**
 * Handles one form post.
 *   kind     "enquiry" | "layout"
 *   limit    largest request body, in bytes
 *   build(b) -> { fields: {name, email, date, location}, rows: [[label, value]], extraHtml?, attachments? }
 *            (throws BadRequest with a message for the person if something's wrong)
 */
export async function handleForm(req, res, kind, limit, build) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return json(res, 405, { error: "Use POST." }); }
  if (!sameOrigin(req)) return json(res, 403, { error: "Not allowed." });
  let b;
  try { b = await readJson(req, limit); }
  catch (e) { return json(res, e instanceof BadRequest && e.message === "too large" ? 413 : 400, { error: e.message === "too large" ? "That's too big to send. Try fewer or smaller images." : "Something went wrong with that form." }); }

  // bots: a hidden field people never see, and forms filled in faster than a person could
  if (b.website || (typeof b.elapsed === "number" && b.elapsed < 2500)) return json(res, 200, { ok: true });
  if (!(await underLimit(`${kind}:${clientIp(req)}`, 6, 600))) return json(res, 429, { error: "That's a lot of messages from here in a short time. Try again in a few minutes, or email info@modul-labs.com." });

  const name = line(b.name, 100), email = line(b.email, 200).toLowerCase();
  if (!name) return json(res, 400, { error: "Add your name so we know who to reply to.", field: "name" });
  if (!EMAIL_RE.test(email)) return json(res, 400, { error: "Add an email address we can reply to.", field: "email" });

  let msg;
  try { msg = build({ ...b, name, email }); }
  catch (e) { if (e instanceof BadRequest) return json(res, 400, { error: e.message }); throw e; }

  if (!mailConfigured()) { await logSend({ form: kind, name, email, ok: false, error: "Sending isn't set up (GMAIL_USER / GMAIL_APP_PASSWORD)" }); return json(res, 503, { error: FAIL }); }

  const s = await getSettings(), f = s.forms[kind];
  const fields = { ...msg.fields, name, email, first: safeFirstName(name) };
  try {
    await sendMail({ fromName: s.fromName, to: f.to, cc: f.cc, bcc: f.bcc, replyTo: { name, address: email },
      subject: line(fill(f.subject, fields), 200), text: msg.text, html: msg.html, attachments: msg.attachments });
  } catch (e) {
    await logSend({ form: kind, name, email, ok: false, error: line(e.message, 200) });
    return json(res, 502, { error: FAIL });
  }
  let autoReply = null;
  if (f.autoReply.on) {
    const reply = { first: fields.first };   // only the cleaned first name goes back out
    try {
      await sendMail({ fromName: s.fromName, to: [email], replyTo: f.to[0], subject: line(fill(f.autoReply.subject, reply), 200), text: fill(f.autoReply.body, reply) });
      autoReply = "sent";
    } catch (e) { autoReply = `failed: ${line(e.message, 120)}`; }
  }
  await logSend({ form: kind, name, email, ok: true, to: f.to, autoReply });
  return json(res, 200, { ok: true });
}
