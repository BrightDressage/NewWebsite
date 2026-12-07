// Records one page view. Called by a tiny script on every public page.
import { statsStore, ukDay, isBot, sourceOf } from "../lib/stats.mjs";

const clip = (s, n) => String(s == null ? "" : s).replace(/[^\w\-\/.:?=&%+ ]/g, "").slice(0, n);

export default async (req, context) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const ua = req.headers.get("user-agent") || "";
  if (isBot(ua)) return new Response(null, { status: 204 });
  let b = {};
  try { b = JSON.parse(await req.text()); } catch (e) {}
  const path = clip(b.p, 120).split("?")[0] || "/";
  if (/^\/(register|vouchers-admin|stats)/.test(path)) return new Response(null, { status: 204 });
  const src = sourceOf({ utm: b.u, ref: b.r, ua, fbclid: b.f, gclid: b.g });
  const day = ukDay();
  // A daily, one-way fingerprint so repeat views from the same device count as one visitor.
  // It cannot be turned back into an IP address and changes every day.
  const ip = context.ip || req.headers.get("x-nf-client-connection-ip") || "";
  const raw = new TextEncoder().encode(day + "|" + ip + "|" + ua + "|" + (process.env.STATS_SALT || "bd"));
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", raw))).slice(0, 6).map((x) => x.toString(16).padStart(2, "0")).join("");
  const rec = {
    t: Date.now(), p: path, s: src, c: clip(b.c, 40),
    co: (context.geo && context.geo.country && context.geo.country.code) || "",
    m: /Mobi|iPhone|Android/i.test(ua) ? 1 : 0, v: hash,
  };
  // A click on a Book button (k = "book", e = which event), rather than a page view
  if (b.k === "book") { rec.k = "book"; rec.e = clip(b.e, 60); }
  const store = await statsStore();
  await store.setJSON("v/" + day + "/" + rec.t.toString(36) + Math.random().toString(36).slice(2, 6), rec);
  return new Response(null, { status: 204 });
};

export const config = { path: "/api/track" };
