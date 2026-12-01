// Voucher tracker for Joe: lists every voucher sold and lets him mark them used or record a remaining balance.
// Protected by VOUCHER_ADMIN_PASSWORD (sent in the x-admin-password header).
import { stripe, voucherFrom } from "../lib/voucher.mjs";

export default async (req) => {
  const pw = process.env.VOUCHER_ADMIN_PASSWORD;
  if (!pw || req.headers.get("x-admin-password") !== pw) return Response.json({ error: "unauthorised" }, { status: 401 });
  try {
    if (req.method === "POST") {
      const b = await req.json();
      if (!/^pi_[A-Za-z0-9]+$/.test(b.id || "")) return Response.json({ error: "id" }, { status: 400 });
      const form = {};
      if (["Unused", "Part used", "Used"].includes(b.status)) form["metadata[status]"] = b.status;
      if (b.balance !== undefined && !isNaN(Number(b.balance))) form["metadata[balance]"] = String(Math.max(0, Number(b.balance)));
      if (b.note !== undefined) form["metadata[note]"] = String(b.note).slice(0, 300);
      await stripe("payment_intents/" + b.id, { method: "POST", form });
      return Response.json({ ok: true });
    }
    const q = encodeURIComponent("metadata['type']:'gift_voucher' AND status:'succeeded'");
    let all = [], page = "";
    for (let i = 0; i < 10; i++) {
      const r = await stripe(`payment_intents/search?query=${q}&limit=100${page ? "&page=" + encodeURIComponent(page) : ""}`);
      all = all.concat(r.data);
      if (!r.has_more) break;
      page = r.next_page;
    }
    const rows = all.map((pi) => ({
      id: pi.id,
      ...voucherFrom(pi.metadata, pi.created),
      created: pi.created,
      buyerEmail: pi.metadata.buyer_email || "",
      status: pi.metadata.status || "Unused",
      balance: pi.metadata.balance || pi.metadata.amount,
      note: pi.metadata.note || "",
      delivery: pi.metadata.recipient_email ? (pi.metadata.recipient_email + (pi.metadata.send_on ? " on " + pi.metadata.send_on : "") + (pi.metadata.recipient_emailed === "yes" ? " (sent)" : " (not sent yet)")) : "Buyer only",
    })).sort((a, b) => b.created - a.created);
    return Response.json({ vouchers: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
};

export const config = { path: "/api/vouchers-admin" };
