// Runs every hour. Sends recipient emails on their chosen delivery date (from 8am UK),
// and catches any voucher whose emails did not go when it was bought (e.g. the buyer closed the page).
import { stripe, voucherFrom, deliver, recipientDue, saveToStripe, manualStore, saveToManual } from "../lib/voucher.mjs";

export default async () => {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.RESEND_API_KEY) return new Response("not configured");
  const since = Math.floor(Date.now() / 1000) - 400 * 86400;
  const q = encodeURIComponent(`metadata['type']:'gift_voucher' AND status:'succeeded' AND created>${since}`);
  let page = "", sent = 0;
  for (let i = 0; i < 10; i++) {
    const r = await stripe(`payment_intents/search?query=${q}&limit=100${page ? "&page=" + encodeURIComponent(page) : ""}`);
    for (const pi of r.data) {
      const v = voucherFrom(pi.metadata, pi.created);
      if (v.buyerEmailed && !recipientDue(v) && pi.metadata.joe_notified === "yes") continue;
      const ss = await stripe("checkout/sessions?limit=1&payment_intent=" + pi.id);
      const sess = ss.data[0];
      if (!sess) continue;
      await deliver(pi, v, "https://brightdressage.com/gift-vouchers/voucher?session_id=" + sess.id, sess, saveToStripe(pi.id));
      sent++;
    }
    if (!r.has_more) break;
    page = r.next_page;
  }
  // Vouchers Joe issued himself: send any recipient emails now due
  try {
    const store = await manualStore();
    const { blobs } = await store.list();
    for (const b of blobs) {
      const rec = await store.get(b.key, { type: "json" });
      if (!rec) continue;
      const v = voucherFrom(rec.metadata, rec.created);
      if (!recipientDue(v)) continue;
      await deliver(rec, v, "https://brightdressage.com/gift-vouchers/voucher?code=" + b.key, null, saveToManual(store, b.key), { manual: true });
      sent++;
    }
  } catch (e) {}
  return new Response("checked " + sent);
};

export const config = { schedule: "@hourly" };
