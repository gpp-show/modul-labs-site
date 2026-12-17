// Tests for the Vercel functions in web/api. Everything runs against stand-ins: an in-memory store
// (MODUL_STORE=memory) and a fake mailer that records messages, so no real settings, inbox or Gmail are touched.
// Run: cd web && npm test
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

process.env.MODUL_STORE = "memory";
process.env.ADMIN_PASSWORD = "correct horse battery";
delete process.env.GMAIL_USER; delete process.env.GMAIL_APP_PASSWORD;
delete process.env.SMTP_HOST; delete process.env.SMTP_USER; delete process.env.SMTP_PASS;
delete process.env.KV_REST_API_URL; delete process.env.UPSTASH_REDIS_REST_URL;

const api = (p) => import(new URL(`../web/api/${p}`, import.meta.url));
const { default: enquiry } = await api("enquiry.js");
const { default: layout } = await api("layout.js");
const { default: login } = await api("admin/login.js");
const { default: logout } = await api("admin/logout.js");
const { default: status } = await api("admin/status.js");
const { default: settings } = await api("admin/settings.js");
const { default: sendTest } = await api("admin/test.js");
const { _resetMemoryStore } = await api("_lib/store.js");

// ---------- stand-ins ----------
let sent = [], failNext = false;
const mailer = { async sendMail(m) { if (failNext) { failNext = false; throw new Error("535 bad credentials"); } sent.push(m); return { messageId: "x" }; } };
let ipCounter = 0;
beforeEach(() => { _resetMemoryStore(); sent = []; failNext = false; globalThis.__modulMailer = mailer; ipCounter++; });

async function call(handler, { method = "POST", body, headers = {}, ip } = {}) {
  const req = { method, body, socket: { remoteAddress: "127.0.0.1" },
    headers: { host: "modul.test", "content-type": "application/json", "x-forwarded-for": ip || `10.0.0.${ipCounter}`, ...headers } };
  const out = { headers: {} };
  const res = { statusCode: 200, setHeader(k, v) { out.headers[k.toLowerCase()] = v; }, end(s) { out.body = s; } };
  await handler(req, res);
  return { status: res.statusCode, headers: out.headers, json: out.body ? JSON.parse(out.body) : null };
}
const person = { name: "Aroha Smith", email: "aroha@example.com", date: "2027-03-20", location: "Shed 10, Auckland", event: "Launch <script>alert(1)</script>", extras: ["Neon", "Not a real extra"], elapsed: 9000 };
async function signIn() {
  const r = await call(login, { body: { password: "correct horse battery" } });
  assert.equal(r.status, 200);
  return r.headers["set-cookie"].split(";")[0];
}

// ---------- the enquiry form ----------
test("an enquiry goes to the studio, with their address to reply to", async () => {
  const r = await call(enquiry, { body: person });
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  const m = sent[0];
  assert.deepEqual(m.to, ["info@modul-labs.com"]);
  assert.deepEqual(m.replyTo, { name: "Aroha Smith", address: "aroha@example.com" });
  assert.equal(m.subject, "New enquiry from Aroha Smith");
  assert.match(m.text, /Event date: Saturday 20 March 2027/);
  assert.match(m.text, /Extras: Neon$/m);                              // unknown extras dropped
  assert.ok(m.html.includes("&lt;script&gt;") && !m.html.includes("<script>"), "what they typed is escaped in the HTML");
});

test("an enquiry without extras (the form no longer asks) has no Extras line", async () => {
  const { extras, ...noExtras } = person;
  const r = await call(enquiry, { body: noExtras, ip: "10.9.9.9" });
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  assert.doesNotMatch(sent[0].text, /Extras/);
});

test("missing or bad email is refused with a message for the person", async () => {
  const r = await call(enquiry, { body: { ...person, email: "nope" } });
  assert.equal(r.status, 400); assert.equal(r.json.field, "email"); assert.equal(sent.length, 0);
});

test("bots: the hidden field, or a form filled in too fast, look fine but send nothing", async () => {
  assert.equal((await call(enquiry, { body: { ...person, website: "http://spam" } })).status, 200);
  assert.equal((await call(enquiry, { body: { ...person, elapsed: 400 } })).status, 200);
  assert.equal(sent.length, 0);
});

test("more than six sends from one place in ten minutes are held back", async () => {
  for (let i = 0; i < 6; i++) assert.equal((await call(enquiry, { body: person, ip: "9.9.9.9" })).status, 200);
  const r = await call(enquiry, { body: person, ip: "9.9.9.9" });
  assert.equal(r.status, 429); assert.equal(sent.length, 6);
});

test("a post from another website is refused", async () => {
  const r = await call(enquiry, { body: person, headers: { origin: "https://evil.example" } });
  assert.equal(r.status, 403); assert.equal(sent.length, 0);
});

test("if Gmail refuses, the person sees an error and the admin log records why", async () => {
  failNext = true;
  const r = await call(enquiry, { body: person });
  assert.equal(r.status, 502); assert.match(r.json.error, /info@modul-labs.com/);
  const cookie = await signIn();
  const s = await call(status, { method: "GET", headers: { cookie } });
  assert.equal(s.json.log[0].ok, false); assert.match(s.json.log[0].error, /535/);
});

test("without Gmail set up, forms say so instead of pretending to send", async () => {
  globalThis.__modulMailer = undefined;
  const r = await call(enquiry, { body: person });
  assert.equal(r.status, 503); assert.equal(sent.length, 0);
});

// ---------- the admin page ----------
test("settings need signing in", async () => {
  assert.equal((await call(settings, { method: "GET" })).status, 401);
  assert.equal((await call(login, { body: { password: "wrong" } })).status, 401);
});

test("five wrong passwords lock sign-in for a while, even for the right one", async () => {
  for (let i = 0; i < 5; i++) await call(login, { body: { password: "wrong" }, ip: "8.8.8.8" });
  assert.equal((await call(login, { body: { password: "correct horse battery" }, ip: "8.8.8.8" })).status, 429);
});

test("a tampered or expired cookie doesn't count as signed in", async () => {
  const cookie = await signIn();
  const [name, value] = cookie.split("=");
  const [exp, mac] = value.split(".");
  assert.equal((await call(settings, { method: "GET", headers: { cookie: `${name}=${Number(exp) + 9e9}.${mac}` } })).status, 401);
  assert.equal((await call(settings, { method: "GET", headers: { cookie: `${name}=${exp}.${mac}x` } })).status, 401);
  assert.equal((await call(settings, { method: "GET", headers: { cookie } })).status, 200);
});

test("changing the password signs everyone out", async () => {
  const cookie = await signIn();
  process.env.ADMIN_PASSWORD = "a new password";
  try { assert.equal((await call(settings, { method: "GET", headers: { cookie } })).status, 401); }
  finally { process.env.ADMIN_PASSWORD = "correct horse battery"; }
});

test("saving checks every address, then the forms use the new recipients", async () => {
  const cookie = await signIn();
  const { json: { settings: s } } = await call(settings, { method: "GET", headers: { cookie } });
  s.forms.enquiry.to = ["sales@modul-labs.com", "not-an-email"];
  let r = await call(settings, { method: "PUT", headers: { cookie }, body: { settings: s } });
  assert.equal(r.status, 400); assert.match(r.json.errors["forms.enquiry.to"], /not-an-email/);

  s.forms.enquiry.to = "Sales@Modul-Labs.com, jason@modul-labs.com";   // a pasted list works too
  s.forms.enquiry.cc = ["ops@modul-labs.com"]; s.forms.enquiry.bcc = [];
  s.forms.enquiry.subject = "Enquiry: {name} ({date})\r\nBcc: someone@evil.example";
  r = await call(settings, { method: "PUT", headers: { cookie }, body: { settings: s } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.settings.forms.enquiry.to, ["sales@modul-labs.com", "jason@modul-labs.com"]);

  await call(enquiry, { body: person });
  const m = sent.at(-1);
  assert.deepEqual(m.to, ["sales@modul-labs.com", "jason@modul-labs.com"]);
  assert.deepEqual(m.cc, ["ops@modul-labs.com"]);
  assert.ok(!/[\r\n]/.test(m.subject), "no line breaks can sneak extra headers into the subject");
  assert.match(m.subject, /^Enquiry: Aroha Smith \(Saturday 20 March 2027\)/);
});

test("changes have to come from the admin page itself, as JSON", async () => {
  const cookie = await signIn();
  const body = { settings: {} };
  assert.equal((await call(settings, { method: "PUT", headers: { cookie, origin: "https://evil.example" }, body })).status, 403);
  assert.equal((await call(settings, { method: "PUT", headers: { cookie, "content-type": "text/plain" }, body })).status, 403);
});

test("signing out clears the cookie", async () => {
  const r = await call(logout, { body: {} });
  assert.match(r.headers["set-cookie"], /Max-Age=0/);
});

test("the auto-reply carries only a cleaned first name, nothing else they typed", async () => {
  const cookie = await signIn();
  const { json: { settings: s } } = await call(settings, { method: "GET", headers: { cookie } });
  s.forms.enquiry.autoReply = { on: true, subject: "Thanks {first}", body: "Hi {first}, about {location} from {email}" };
  await call(settings, { method: "PUT", headers: { cookie }, body: { settings: s } });

  await call(enquiry, { body: person });
  const reply = sent.at(-1);
  assert.deepEqual(reply.to, ["aroha@example.com"]);
  assert.equal(reply.subject, "Thanks Aroha");
  assert.equal(reply.text, "Hi Aroha, about  from ");

  await call(enquiry, { body: { ...person, name: "http://spam.example Click here" } });
  assert.equal(sent.at(-1).subject, "Thanks there");
  await call(enquiry, { body: { ...person, name: "Visit www.spam.example now" } });
  assert.equal(sent.at(-1).subject, "Thanks Visit", "only the first word, so the link never goes out");
});

test("a test email goes to the saved recipients, marked as a test", async () => {
  const cookie = await signIn();
  const r = await call(sendTest, { headers: { cookie }, body: { form: "layout" } });
  assert.equal(r.status, 200);
  assert.match(sent.at(-1).subject, /^\[Test\] Layout request from Test Person/);
  assert.deepEqual(sent.at(-1).to, ["info@modul-labs.com"]);
});

// ---------- Try a layout ----------
const png = "data:image/png;base64," + Buffer.from("fake-png").toString("base64");
const jpg = "data:image/jpeg;base64," + Buffer.from("fake-jpg").toString("base64");
const aLayout = { name: "Sam Lee", email: "sam@example.com", elapsed: 20000, notes: "Corner stand",
  parts: { counts: { "1240 × 2480": 4, "620 × 2480": 2 }, skins: ["Fern", "Your image: brand.png"] },
  startedFrom: "u6", layout: [{ size: "1240 × 2480", start: [0, 0], direction: "+x", skin: "fern" }],
  snapshot: jpg, artwork: [{ name: "brand.png", data: png }, { name: "../../etc/passwd", data: "data:text/html;base64,PGgxPg==" }, { name: "huge.tif", data: null }] };

test("a layout arrives with its picture, the artwork and the layout file", async () => {
  const r = await call(layout, { body: aLayout });
  assert.equal(r.status, 200);
  const m = sent[0];
  assert.equal(m.subject, "Layout request from Sam Lee");
  const names = m.attachments.map((a) => a.filename);
  assert.deepEqual(names, ["modul-layout.jpg", "brand.png", "modul-layout.json"]);
  assert.equal(m.attachments[0].cid, "layout@modul");
  assert.match(m.html, /cid:layout@modul/);
  assert.match(m.text, /4 × 1240 × 2480/);
  assert.match(m.text, /Artwork not attached: etc_passwd, huge.tif/, "unsafe or missing files are listed, not attached");
});

test("extras added in the builder are listed in the email and the layout file", async () => {
  const body = { ...aLayout, parts: { ...aLayout.parts, extras: { "TV on a stand": 1, Sofa: 2, "<b>x</b>": 0 } },
    extras: [{ item: "Sofa", at: [1, 1.5], turned: 45 }] };
  const r = await call(layout, { body });
  assert.equal(r.status, 200);
  const m = sent[0];
  assert.match(m.text, /1 × TV on a stand/);
  assert.match(m.text, /2 × Sofa/);
  assert.doesNotMatch(m.text, /<b>x<\/b>/, "a zero count is left out");
  const file = JSON.parse(m.attachments.find((a) => a.filename === "modul-layout.json").content.toString());
  assert.deepEqual(file.extras, [{ item: "Sofa", at: [1, 1.5], turned: 45 }]);
});

test("an empty layout is refused", async () => {
  const r = await call(layout, { body: { ...aLayout, parts: { counts: {} } } });
  assert.equal(r.status, 400); assert.equal(sent.length, 0);
});

test("a body over the limit is refused cleanly", async () => {
  const r = await call(layout, { body: JSON.stringify({ ...aLayout, notes: "x".repeat(5 * 1024 * 1024) }) });
  assert.equal(r.status, 413);
});
