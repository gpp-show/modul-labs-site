// POST /api/enquiry: the enquiry form at the bottom of the home page.
import { handleForm, studioBody, line, block, niceDate } from "./_lib/forms.js";
import { BadRequest } from "./_lib/http.js";

const EXTRAS = new Set(["Custom artwork", "3D acrylic", "Neon", "Live florals", "Lighting or screens", "Skin storage"]);

export default function handler(req, res) {
  return handleForm(req, res, "enquiry", 64 * 1024, (b) => {
    const date = niceDate(line(b.date, 40)), location = line(b.location, 200), event = block(b.event, 5000);
    if (b.extras != null && !Array.isArray(b.extras)) throw new BadRequest("Something went wrong with that form.");
    const extras = (b.extras || []).map((x) => line(x, 60)).filter((x) => EXTRAS.has(x));
    // the form no longer asks for extras; an older page may still send them, so they're listed only when there are any
    const rows = [["Name", b.name], ["Email", b.email], ["Event date", date], ["Location", location], ["About the event", event],
      ...(extras.length ? [["Extras", extras.join(", ")]] : [])];
    return { fields: { date, location }, ...studioBody(`New enquiry from ${b.name}`, rows) };
  });
}
