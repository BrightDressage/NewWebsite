// Joe's Register API (password protected, same password as the voucher tracker).
// ?kind=buyer or ?kind=client
import { regStore, adminOk, newId, clean, cleanRecord, KINDS, LOG_TYPES, toCSV } from "../lib/register.mjs";

export default async (req) => {
  if (!adminOk(req)) return Response.json({ error: "unauthorised" }, { status: 401 });
  const kind = new URL(req.url).searchParams.get("kind");
  if (!KINDS[kind]) return Response.json({ error: "kind" }, { status: 400 });
  const store = await regStore(kind);
  try {
    if (req.method === "GET") {
      const { blobs } = await store.list();
      const people = (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
      if (new URL(req.url).searchParams.get("format") === "csv") {
        const day = new Date().toLocaleDateString("en-GB", { timeZone: "Europe/London" }).split("/").join("-");
        return new Response(toCSV(kind, people), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="bright-dressage-${KINDS[kind]}-${day}.csv"`, "Cache-Control": "no-store" } });
      }
      return Response.json({ people }, { headers: { "Cache-Control": "no-store" } });
    }
    const b = await req.json();
    const now = Date.now();
    if (b.action === "save") {
      const data = cleanRecord(b.person || {}, kind);
      if (!data.name) return Response.json({ error: "name" }, { status: 400 });
      let rec = b.id ? await store.get(String(b.id), { type: "json" }) : null;
      if (b.id && !rec) return Response.json({ error: "missing" }, { status: 404 });
      if (!rec) rec = { id: newId(kind[0]), created: now, log: [] };
      Object.assign(rec, data, { updated: now });
      await store.setJSON(rec.id, rec);
      return Response.json({ person: rec });
    }
    const rec = await store.get(String(b.id || ""), { type: "json" });
    if (!rec) return Response.json({ error: "missing" }, { status: 404 });
    if (b.action === "log") {
      const p = clean(b.text, 2000);
      if (!p) return Response.json({ error: "text" }, { status: 400 });
      (rec.log = rec.log || []).push({ id: newId("a"), t: LOG_TYPES.includes(b.type) ? b.type : "Note", d: now, p });
      if (b.clearNext) { rec.nextOn = ""; rec.nextWhat = ""; }
      rec.updated = now;
      await store.setJSON(rec.id, rec);
      return Response.json({ person: rec });
    }
    if (b.action === "unlog") {
      rec.log = (rec.log || []).filter((l) => l.id !== b.logId);
      await store.setJSON(rec.id, rec);
      return Response.json({ person: rec });
    }
    if (b.action === "delete") {
      await store.delete(rec.id);
      return Response.json({ ok: true });
    }
    return Response.json({ error: "action" }, { status: 400 });
  } catch (e) {
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
};

export const config = { path: "/api/register" };
