// Visit stats for the private dashboard (same password as the voucher tracker).
import { statsStore, ukDay } from "../lib/stats.mjs";
import { adminOk } from "../lib/register.mjs";

export default async (req) => {
  if (!adminOk(req)) return Response.json({ error: "unauthorised" }, { status: 401 });
  const days = Math.min(90, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 30));
  const store = await statsStore();
  // Remove test visits (source "Test") so they don't skew the numbers.
  if (req.method === "POST") {
    const { blobs } = await store.list({ prefix: "v/" });
    let removed = 0;
    for (const b of blobs) { const r = await store.get(b.key, { type: "json" }); if (r && (r.s === "Test" || r.p === "/__test")) { await store.delete(b.key); removed++; } }
    return Response.json({ removed });
  }
  const list = [];
  for (let i = 0; i < days; i++) list.push(ukDay(new Date(Date.now() - i * 864e5)));
  const out = [];
  for (const day of list) {
    const { blobs } = await store.list({ prefix: "v/" + day + "/" });
    const recs = (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
    for (const r of recs) out.push({ d: day, p: r.p, s: r.s, c: r.c, co: r.co, m: r.m, v: r.v, t: r.t, k: r.k, e: r.e });
  }
  return Response.json({ days, views: out }, { headers: { "Cache-Control": "no-store" } });
};

export const config = { path: "/api/stats" };
