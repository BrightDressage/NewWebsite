// Runs automatically when someone sends a form on the website.
// Horse sale enquiries ("Horse Sales: <horse>") are added to Joe's Buyer Register,
// or added as new activity if that email address is already on file.
import { regStore, newId } from "../lib/register.mjs";

const clean = (s, n) => String(s == null ? "" : s).trim().slice(0, n);

export default async (req) => {
  try {
    const { payload } = await req.json();
    const d = (payload && payload.data) || {};
    const service = clean(d.service, 120);
    if (!/^Horse Sales:/i.test(service)) return new Response("ignored");
    if (d["bot-field"]) return new Response("ignored");
    const horse = clean(service.replace(/^Horse Sales:\s*/i, ""), 80);
    const slug = horse.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const email = clean(d.email, 120).toLowerCase();
    const phone = clean(d.phone || ((String(d.message || "").match(/Phone:\s*([+0-9 ()-]{6,})/) || [])[1]), 40);
    const now = Date.now();
    const entry = { id: newId("a"), t: "Note", d: now, p: "Website enquiry about " + horse + ": " + clean(d.message, 1500) };
    const store = await regStore("buyer");
    let rec = null;
    if (email) {
      const { blobs } = await store.list();
      for (const b of blobs) {
        const r = await store.get(b.key, { type: "json" });
        if (r && (r.email || "").toLowerCase() === email) { rec = r; break; }
      }
    }
    if (rec) {
      rec.log = rec.log || [];
      rec.log.push(entry);
      if (!(rec.horses || []).some((h) => h.slug === slug)) (rec.horses = rec.horses || []).push({ slug, name: horse, note: "Enquired" });
      if (!rec.phone && phone) rec.phone = phone;
      rec.updated = now;
    } else {
      rec = { id: newId(), created: now, updated: now, name: clean(d.name, 80) || "Website enquiry", phone, email,
        location: clean(d.country, 80), source: "Website enquiry", status: "New", horses: [{ slug, name: horse, note: "Enquired" }], log: [entry] };
    }
    await store.setJSON(rec.id, rec);
    return new Response("added");
  } catch (e) {
    return new Response("error", { status: 200 });
  }
};
