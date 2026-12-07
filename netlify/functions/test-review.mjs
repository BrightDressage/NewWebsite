// Test Review API for riders: start a review, upload the video in pieces, pay with Stripe, confirm payment, view feedback.
//   POST ?a=create        {name, email, phone, country, test, horse, notes, region, consent, video:{size,type,name,duration}, sheet}
//   POST ?a=part&id&k&f&n  raw bytes of one 4 MB piece (f = video, sheet, or feedback for Joe with the admin password)
//   POST ?a=done          {id, k}  -> Stripe Checkout link
//   GET  ?a=paid&session_id=...    -> confirms the payment
//   GET  ?a=view&id&k              -> what the rider's feedback page shows
import { stripe } from "../lib/voucher.mjs";
import { CHUNK, PRICES, MAX_BYTES, mediaStore, reviewStore, getReview, saveReview, markPaid, publicView, secret, clean, adminOk, deleteMedia } from "../lib/testreview.mjs";

const json = (o, status = 200) => Response.json(o, { status, headers: { "Cache-Control": "no-store" } });
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const fileInfo = (f, max) => {
  if (!f) return null;
  const size = Math.floor(Number(f.size));
  if (!(size > 0 && size <= max)) return null;
  return { size, type: clean(f.type, 60) || "application/octet-stream", name: clean(f.name, 120), parts: Math.ceil(size / CHUNK), uploaded: false };
};

export default async (req) => {
  const u = new URL(req.url), a = u.searchParams.get("a");
  try {
    if (a === "create" && req.method === "POST") {
      const b = await req.json();
      const r = {
        id: "tr" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), key: secret(), created: Date.now(), status: "Uploading",
        name: clean(b.name, 80), email: clean(b.email, 120).toLowerCase(), phone: clean(b.phone, 40), country: clean(b.country, 80),
        test: clean(b.test, 120), horse: clean(b.horse, 80), notes: clean(b.notes, 1200),
        region: b.region === "usd" ? "usd" : "gbp", consent: !!b.consent,
        duration: Math.round(Number(b.video && b.video.duration) || 0),
        video: fileInfo(b.video, MAX_BYTES), sheet: fileInfo(b.sheet, 25 * 1024 * 1024),
      };
      if (!r.name || !emailOk(r.email) || !r.test || !r.consent) return json({ error: "details" }, 400);
      if (!r.video) return json({ error: "video" }, 400);
      if (r.duration > 11 * 60) return json({ error: "length" }, 400);
      await saveReview(r);
      return json({ id: r.id, k: r.key, chunk: CHUNK });
    }

    if (a === "part" && req.method === "POST") {
      const f = u.searchParams.get("f"), n = Number(u.searchParams.get("n"));
      const r = await getReview(u.searchParams.get("id"));
      if (!r || !["video", "sheet", "feedback"].includes(f) || !Number.isInteger(n) || n < 0) return json({ error: "bad" }, 400);
      if (f === "feedback") {
        if (!adminOk(req) || !r.feedbackPending || n >= r.feedbackPending.parts) return json({ error: "unauthorised" }, 401);
      } else if (u.searchParams.get("k") !== r.key || r.status !== "Uploading" || !r[f] || n >= r[f].parts) {
        return json({ error: "unauthorised" }, 401);
      }
      const buf = await req.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > CHUNK) return json({ error: "size" }, 400);
      await (await mediaStore()).set(`${r.id}/${f}/${n}`, buf);
      return json({ ok: true });
    }

    if (a === "done" && req.method === "POST") {
      const b = await req.json();
      const r = await getReview(b.id);
      if (!r || b.k !== r.key) return json({ error: "missing" }, 404);
      if (r.status !== "Uploading" && r.status !== "Awaiting payment") return json({ error: "done" }, 400);
      const m = await mediaStore();
      for (const f of ["video", "sheet"]) {
        if (!r[f]) continue;
        const { blobs } = await m.list({ prefix: `${r.id}/${f}/` });
        if (blobs.length !== r[f].parts) return json({ error: "incomplete", f }, 409);
        r[f].uploaded = true;
      }
      const price = PRICES[r.region];
      const origin = u.origin;
      const meta = { type: "test_review", review_id: r.id };
      const form = {
        mode: "payment",
        customer_email: r.email,
        "payment_intent_data[receipt_email]": r.email,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": r.region,
        "line_items[0][price_data][unit_amount]": String(price.amount * 100),
        "line_items[0][price_data][product_data][name]": "Test Review with Joseph Bright",
        "line_items[0][price_data][product_data][description]": (r.test || "Dressage test") + (r.horse ? " on " + r.horse : ""),
        success_url: `${origin}/test-review?paid=1&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/test-review?cancelled=1&id=${r.id}&k=${r.key}`,
      };
      for (const [k, v] of Object.entries(meta)) { form[`metadata[${k}]`] = v; form[`payment_intent_data[metadata][${k}]`] = v; }
      const s = await stripe("checkout/sessions", { method: "POST", form });
      r.status = "Awaiting payment";
      r.sessionId = s.id;
      r.price = price.label;
      await saveReview(r);
      return json({ url: s.url });
    }

    if (a === "paid") {
      const sid = u.searchParams.get("session_id") || "";
      if (!/^cs_[A-Za-z0-9_]+$/.test(sid)) return json({ error: "missing" }, 400);
      const s = await stripe("checkout/sessions/" + sid);
      if (s.payment_status !== "paid" || !s.metadata || s.metadata.type !== "test_review") return json({ error: "not paid" }, 402);
      const r = await getReview(s.metadata.review_id);
      if (!r) return json({ error: "missing" }, 404);
      const cur = (s.currency || r.region).toLowerCase();
      await markPaid(r, (cur === "usd" ? "$" : "£") + (s.amount_total / 100));
      return json({ ok: true, name: (r.name || "").split(" ")[0], email: r.email });
    }

    if (a === "view") {
      const r = await getReview(u.searchParams.get("id"));
      if (!r || u.searchParams.get("k") !== r.key || r.status !== "Done") return json({ error: "missing" }, 404);
      return json(publicView(r));
    }

    if (a === "cancel" && req.method === "POST") {
      const b = await req.json();
      const r = await getReview(b.id);
      if (r && b.k === r.key && (r.status === "Uploading" || r.status === "Awaiting payment")) {
        await deleteMedia(r.id);
        await (await reviewStore()).delete(r.id);
      }
      return json({ ok: true });
    }
    return json({ error: "action" }, 400);
  } catch (e) {
    return json({ error: "unavailable" }, 502);
  }
};

export const config = { path: "/api/test-review" };
