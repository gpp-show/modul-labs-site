// Sending, using whichever mail settings the Vercel project has:
//   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS   the contact-form settings the live Modul project already uses
//   GMAIL_USER, GMAIL_APP_PASSWORD               or a Google Workspace mailbox with an app password (smtp.gmail.com)
// The SMTP_* settings win when both are set. Mail is sent from SMTP_USER / GMAIL_USER.
// Tests and the local dev server set globalThis.__modulMailer to a stand-in, so nothing is ever really sent.

let transport = null;

const env = process.env;
const smtpSet = () => Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
const gmailSet = () => Boolean(env.GMAIL_USER && env.GMAIL_APP_PASSWORD);
export const mailConfigured = () => Boolean(globalThis.__modulMailer || smtpSet() || gmailSet());
export const senderAddress = () => (smtpSet() ? env.SMTP_USER : env.GMAIL_USER) || "info@modul-labs.com";

async function getTransport() {
  if (globalThis.__modulMailer) return globalThis.__modulMailer;
  if (!transport) {
    const { default: nodemailer } = await import("nodemailer");
    const timeouts = { connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 };
    if (smtpSet()) {
      const port = Number(env.SMTP_PORT) || 587;
      transport = nodemailer.createTransport({
        host: env.SMTP_HOST.trim(), port, secure: port === 465,
        auth: { user: env.SMTP_USER.trim(), pass: env.SMTP_PASS }, ...timeouts,
      });
    } else {
      transport = nodemailer.createTransport({
        host: "smtp.gmail.com", port: 465, secure: true,
        auth: { user: env.GMAIL_USER, pass: String(env.GMAIL_APP_PASSWORD).replace(/\s+/g, "") }, ...timeouts,
      });
    }
  }
  return transport;
}

// { fromName, to[], cc[], bcc[], replyTo, subject, text, html, attachments }
export async function sendMail(m) {
  const t = await getTransport();
  return t.sendMail({
    from: { name: m.fromName || "Modul Labs", address: senderAddress() },
    to: m.to, cc: m.cc?.length ? m.cc : undefined, bcc: m.bcc?.length ? m.bcc : undefined,
    replyTo: m.replyTo, subject: m.subject, text: m.text, html: m.html, attachments: m.attachments,
  });
}
