// Returns a paid voucher for the thank-you and view pages, and sends any emails that are due (if email is set up).
import { stripe, voucherFrom, deliver, saveToStripe, manualStore } from "../lib/voucher.mjs";

export default async (req) => {
  const code = (new URL(req.url).searchParams.get("code") || "").toUpperCase();
  if (/^BD-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
    try {
      const rec = await (await manualStore()).get(code, { type: "json" });
      if (!rec) return Response.json({ error: "missing" }, { status: 404, headers: { "Cache-Control": "no-store" } });
      const v = voucherFrom(rec.metadata, rec.created);
      return Response.json({ ...v, emailed: v.buyerEmailed }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) { return Response.json({ error: "unavailable" }, { status: 502, headers: { "Cache-Control": "no-store" } }); }
  }
  const sid = new URL(req.url).searchParams.get("session_id") || "";
  if (!/^cs_[A-Za-z0-9_]+$/.test(sid)) return Response.json({ error: "missing" }, { status: 400 });
  try {
    const s = await stripe("checkout/sessions/" + sid + "?expand[]=payment_intent");
    const pi = s.payment_intent;
    if (s.payment_status !== "paid" || !pi || !pi.metadata || pi.metadata.type !== "gift_voucher") {
      return Response.json({ error: "not paid" }, { status: 402, headers: { "Cache-Control": "no-store" } });
    }
    const v = voucherFrom(pi.metadata, pi.created);
    const link = new URL(req.url).origin + "/gift-vouchers/voucher?session_id=" + sid;
    await deliver(pi, v, link, s, saveToStripe(pi.id));
    const emailed = v.buyerEmailed;
    return Response.json({ ...v, emailed }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: "unavailable" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
};

export const config = { path: "/api/voucher" };
