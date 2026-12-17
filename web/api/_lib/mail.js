// Sending: through Google Workspace's Gmail, signed in as the studio mailbox with an app password.
//   GMAIL_USER          the mailbox that sends, e.g. info@modul-labs.com
//   GMAIL_APP_PASSWORD  a 16-character app password for that mailbox (Google Account > Security > App passwords;
//                       needs 2-Step Verification on, and app passwords allowed by the Workspace admin)
// Tests and the local dev server set globalThis.__modulMailer to a stand-in, so nothing is ever really sent.

let transport = null;

export const mailConfigured = () => Boolean(globalThis.__modulMailer || (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD));
export const senderAddress = () => process.env.GMAIL_USER || "info@modul-labs.com";

async function getTransport() {
  if (globalThis.__modulMailer) return globalThis.__modulMailer;
  if (!transport) {
    const { default: nodemailer } = await import("nodemailer");
    transport = nodemailer.createTransport({
      host: "smtp.gmail.com", port: 465, secure: true,
      auth: { user: process.env.GMAIL_USER, pass: String(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, "") },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    });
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
