// The settings the admin page edits: who each form's emails go to, the subject line, and the optional auto-reply
// to the person who sent it. Stored as one JSON value; anything missing falls back to the defaults below.
import { store, StoreMissing } from "./store.js";

const KEY = "modul:settings";
const STUDIO = () => process.env.MAIL_TO || "info@modul-labs.com";

export const FORMS = {
  enquiry: "Enquiry form (home page)",
  layout: "Designer (layouts page)",
};

const SIGN_OFF = "The Modul Labs team\ninfo@modul-labs.com · +64 9 814 8294";
export function defaults() {
  return {
    fromName: "Modul Labs",
    forms: {
      enquiry: {
        to: [STUDIO()], cc: [], bcc: [],
        subject: "New enquiry from {name}",
        autoReply: { on: false, subject: "Thanks for getting in touch",
          body: `Hi {first},\n\nThanks for getting in touch with Modul Labs. We've got your enquiry and we'll come back to you within two working days.\n\n${SIGN_OFF}` },
      },
      layout: {
        to: [STUDIO()], cc: [], bcc: [],
        subject: "Layout request from {name}",
        autoReply: { on: false, subject: "We've got your layout",
          body: `Hi {first},\n\nThanks for sending us your layout. We'll look it over and come back to you with a quote within two working days.\n\n${SIGN_OFF}` },
      },
    },
  };
}

// ---------- checking what the admin page sends ----------
export const EMAIL_RE = /^[^\s@<>()[\],;:"]+@[^\s@<>()[\],;:"]+\.[^\s@<>()[\],;:"]{2,}$/;
const oneLine = (v, max) => String(v ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
function emails(v, field, errors, { required = false } = {}) {
  const list = (Array.isArray(v) ? v : String(v ?? "").split(/[\s,;]+/)).map((x) => String(x).trim().toLowerCase()).filter(Boolean);
  const bad = list.filter((x) => !EMAIL_RE.test(x));
  if (bad.length) errors[field] = `Not an email address: ${bad.join(", ")}`;
  else if (required && !list.length) errors[field] = "Add at least one address.";
  else if (list.length > 10) errors[field] = "Ten addresses at most.";
  return [...new Set(list)];
}

// returns { settings } or { errors: { "forms.enquiry.to": "..." } }
export function normalise(input) {
  const d = defaults(), errors = {}, out = { fromName: d.fromName, forms: {} };
  const name = oneLine(input?.fromName, 60).replace(/["<>]/g, "");
  out.fromName = name || d.fromName;
  for (const key of Object.keys(FORMS)) {
    const f = input?.forms?.[key] || {}, def = d.forms[key], p = `forms.${key}`;
    const ar = f.autoReply || {};
    out.forms[key] = {
      to: emails(f.to, `${p}.to`, errors, { required: true }),
      cc: emails(f.cc, `${p}.cc`, errors),
      bcc: emails(f.bcc, `${p}.bcc`, errors),
      subject: oneLine(f.subject, 150) || def.subject,
      autoReply: {
        on: ar.on === true,
        subject: oneLine(ar.subject, 150) || def.autoReply.subject,
        body: String(ar.body ?? "").replace(/\r\n?/g, "\n").slice(0, 4000).trim() || def.autoReply.body,
      },
    };
  }
  return Object.keys(errors).length ? { errors } : { settings: out };
}

// ---------- reading and saving ----------
export async function getSettings() {
  try {
    const saved = await store.getJson(KEY);
    if (!saved) return defaults();
    const { settings } = normalise(saved);
    return settings || defaults();
  } catch (e) {
    if (e instanceof StoreMissing) return defaults();   // not connected yet: the forms still send, to the defaults
    throw e;
  }
}
export async function saveSettings(input) {
  const r = normalise(input);
  if (r.errors) return r;
  await store.setJson(KEY, r.settings);
  return r;
}
