// POST /api/layout: "Get a quote" from the Try a layout page. The email to the studio carries the picture of the
// layout (shown in the email and attached), any artwork the person uploaded, and the layout itself as a JSON file.
import { handleForm, studioBody, line, block, niceDate } from "./_lib/forms.js";
import { BadRequest } from "./_lib/http.js";

// Vercel takes request bodies up to 4.5 MB; the page keeps under this and leaves big artwork out if it must
const LIMIT = 4.4 * 1024 * 1024;
const TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml", "application/pdf"]);

function dataUrl(v) {
  const m = /^data:([\w/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(v || ""));
  if (!m || !TYPES.has(m[1].toLowerCase())) return null;
  return { type: m[1].toLowerCase(), content: Buffer.from(m[2], "base64") };
}
const fileName = (v, fallback) => line(v, 120).replace(/[^\w .()-]+/g, "_").replace(/^[._ ]+/, "") || fallback;

export default function handler(req, res) {
  return handleForm(req, res, "layout", LIMIT, (b) => {
    const date = niceDate(line(b.date, 40)), location = line(b.location, 200), notes = block(b.notes, 5000);
    const parts = b.parts && typeof b.parts === "object" ? b.parts : {};
    const counts = Object.entries(parts.counts || {}).filter(([k, n]) => line(k, 60) && Number.isInteger(n) && n > 0 && n < 1000)
      .map(([k, n]) => `${n} × ${line(k, 60)}`);
    const skins = (Array.isArray(parts.skins) ? parts.skins : []).map((s) => line(s, 120)).filter(Boolean).slice(0, 30);
    // extras added in the builder (a TV, a sofa...), counted like the frames
    const extras = Object.entries(parts.extras && typeof parts.extras === "object" ? parts.extras : {})
      .filter(([k, n]) => line(k, 60) && Number.isInteger(n) && n > 0 && n < 1000).slice(0, 40).map(([k, n]) => `${n} × ${line(k, 60)}`);
    if (!counts.length) throw new BadRequest("The layout looks empty. Add a wall or two, then send it.");

    const attachments = [];
    let shot = dataUrl(b.snapshot);
    if (shot && !/^image\/(png|jpeg)$/.test(shot.type)) shot = null;
    if (shot && /^image\/(png|jpeg)$/.test(shot.type)) attachments.push({ filename: `modul-layout.${shot.type === "image/png" ? "png" : "jpg"}`, content: shot.content, contentType: shot.type, cid: "layout@modul" });
    const artwork = (Array.isArray(b.artwork) ? b.artwork : []).slice(0, 12);
    const left = [];
    artwork.forEach((a, i) => {
      const f = dataUrl(a?.data), name = fileName(a?.name, `artwork-${i + 1}`);
      if (f) attachments.push({ filename: name, content: f.content, contentType: f.type });
      else left.push(name);
    });
    if (Array.isArray(b.layout)) {
      const layout = { startedFrom: line(b.startedFrom, 40) || null, parts: { counts: parts.counts, skins, extras: parts.extras || {} },
        panels: b.layout.slice(0, 400), extras: Array.isArray(b.extras) ? b.extras.slice(0, 200) : [] };
      attachments.push({ filename: "modul-layout.json", content: Buffer.from(JSON.stringify(layout, null, 2)), contentType: "application/json" });
    }

    const rows = [["Name", b.name], ["Email", b.email], ["Event date", date], ["Location", location], ["Anything else", notes],
      ["Frames", counts.join("\n")], ["Skins", skins.join("\n")], ["Extras", extras.join("\n")],
      ["Started from", line(b.startedFrom, 40)],
      ["Artwork not attached", left.length ? `${left.join(", ")} (too big to send; ask them for it)` : ""]];
    const extraHtml = shot ? `<p style="margin:22px 0 0"><img src="cid:layout@modul" alt="Their layout" style="max-width:100%;border:1px solid #ddd"></p>` : "";
    return { fields: { date, location }, ...studioBody(`Layout request from ${b.name}`, rows, extraHtml), attachments };
  });
}
