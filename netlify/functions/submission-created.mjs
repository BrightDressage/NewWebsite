// Runs automatically when someone sends a form on the website.
// Horse sale enquiries ("Horse Sales: <horse>") go to Joe's Buyer Register.
// Every other enquiry (contact forms and clinic enquiries) goes to Joe's Client Register as a Prospect.
// If the email address is already on file, the enquiry is added to that person's activity instead.
import { regStore, newId } from "../lib/register.mjs";

const clean = (s, n) => String(s == null ? "" : s).trim().slice(0, n);
const list = (v) => (Array.isArray(v) ? v.join(", ") : clean(v, 300));

async function findByEmail(store, email) {
  if (!email) return null;
  const { blobs } = await store.list();
  for (const b of blobs) {
    const r = await store.get(b.key, { type: "json" });
    if (r && (r.email || "").toLowerCase() === email) return r;
  }
  return null;
}

function clinicSummary(d) {
  const parts = [
    ["Region", d.region], ["Yard", d.yard_name], ["Location", d.location], ["Nearest airport", d.nearest_airport],
    ["Arena", d.arena], ["Size", d.arena_size], ["Stabling", d.stabling], ["Riders", d.riders], ["Levels", list(d.levels)],
    ["Focus", d.focus], ["Format", d.format], ["Spectators", d.spectators], ["Dates", d.preferred_dates],
    ["Alternative", d.alternative_dates], ["Days", d.days], ["Accommodation", d.accommodation], ["Lifts", d.transfers],
    ["Other", d.message],
  ].filter(([, v]) => v && String(v).trim());
  return "Clinic enquiry. " + parts.map(([k, v]) => `${k}: ${clean(v, 400)}`).join(" | ");
}

export default async (req) => {
  try {
    const { payload } = await req.json();
    const d = (payload && payload.data) || {};
    if (d["bot-field"]) return new Response("ignored");
    const form = (payload && payload.form_name) || d["form-name"] || "";
    const service = clean(d.service, 120);
    const email = clean(d.email, 120).toLowerCase();
    const phone = clean(d.phone || ((String(d.message || "").match(/Phone:\s*([+0-9 ()-]{6,})/) || [])[1]), 40);
    const now = Date.now();

    // Horse sale enquiry: Buyer Register
    if (/^Horse Sales:/i.test(service)) {
      const horse = clean(service.replace(/^Horse Sales:\s*/i, ""), 80);
      const slug = horse.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const entry = { id: newId("a"), t: "Note", d: now, p: "Website enquiry about " + horse + ": " + clean(d.message, 1500) };
      const store = await regStore("buyer");
      let rec = await findByEmail(store, email);
      if (rec) {
        (rec.log = rec.log || []).push(entry);
        if (!(rec.horses || []).some((h) => h.slug === slug)) (rec.horses = rec.horses || []).push({ slug, name: horse, note: "Enquired" });
        if (!rec.phone && phone) rec.phone = phone;
        rec.updated = now;
      } else {
        rec = { id: newId(), created: now, updated: now, name: clean(d.name, 80) || "Website enquiry", phone, email,
          location: clean(d.country, 80), source: "Website enquiry", status: "New", horses: [{ slug, name: horse, note: "Enquired" }], log: [entry] };
      }
      await store.setJSON(rec.id, rec);
      return new Response("buyer");
    }

    // Everything else: Client Register
    const isClinic = form === "clinic";
    const note = isClinic ? clinicSummary(d)
      : "Website enquiry" + (service ? " (" + service + ")" : "") + ": " + clean(d.message, 1500);
    const entry = { id: newId("a"), t: isClinic ? "Clinic" : "Note", d: now, p: note };
    const location = clean(d.location || d.country, 80);
    const store = await regStore("client");
    let rec = await findByEmail(store, email);
    if (rec) {
      (rec.log = rec.log || []).push(entry);
      if (!rec.phone && phone) rec.phone = phone;
      if (!rec.location && location) rec.location = location;
      rec.updated = now;
    } else {
      rec = { id: newId(), created: now, updated: now, name: clean(d.name, 80) || "Website enquiry", phone, email, location,
        source: isClinic ? "Clinic enquiry" : "Website enquiry", status: "Prospect",
        services: isClinic ? "Clinic abroad" : clean(service, 120), notes: isClinic ? clean(d.yard_name, 120) : "", log: [entry] };
    }
    await store.setJSON(rec.id, rec);
    return new Response("client");
  } catch (e) {
    return new Response("error", { status: 200 });
  }
};
