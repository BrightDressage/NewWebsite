// Runs every hour: confirms any Test Review payment the rider did not return from (closed the page after paying),
// and clears out uploads that were never paid for after 3 days.
import { stripe } from "../lib/voucher.mjs";
import { reviewStore, markPaid, deleteMedia } from "../lib/testreview.mjs";

export default async () => {
  const st = await reviewStore();
  const { blobs } = await st.list();
  let paid = 0, cleared = 0;
  for (const b of blobs) {
    const r = await st.get(b.key, { type: "json" });
    if (!r || (r.status !== "Uploading" && r.status !== "Awaiting payment")) continue;
    if (r.sessionId && process.env.STRIPE_SECRET_KEY) {
      try {
        const s = await stripe("checkout/sessions/" + r.sessionId);
        if (s.payment_status === "paid") { await markPaid(r, (s.currency === "usd" ? "$" : "£") + s.amount_total / 100); paid++; continue; }
      } catch (e) {}
    }
    if (Date.now() - r.created > 3 * 864e5) { await deleteMedia(r.id); await st.delete(r.id); cleared++; }
  }
  return new Response(`paid ${paid}, cleared ${cleared}`);
};

export const config = { schedule: "@hourly" };
