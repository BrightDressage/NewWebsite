// Voucher tracker for Joe: lists every voucher sold and lets him mark them used or record a remaining balance.
// Protected by VOUCHER_ADMIN_PASSWORD (sent in the x-admin-password header).
import { stripe, voucherFrom, newCode, THEMES, deliver, manualStore, saveToManual, hourLabel } from "../lib/voucher.mjs";
const ukDate = (iso) => iso ? iso.split("-").reverse().join("/") : "";

const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

export default async (req) => {
  const pw = process.env.VOUCHER_ADMIN_PASSWORD;
  if (!pw || req.headers.get("x-admin-password") !== pw) return Response.json({ error: "unauthorised" }, { status: 401 });
  try {
    if (req.method === "POST") {
      const b = await req.json();
      const origin = new URL(req.url).origin;
      if (b.action === "issue") {
        const amount = Math.round(Number(b.amount));
        if (!(amount >= 1 && amount <= 5000)) return Response.json({ error: "amount" }, { status: 400 });
        const store = await manualStore();
        let code = newCode();
        while (await store.get(code)) code = newCode();
        const iso = /^\d{4}-\d{2}-\d{2}$/.test(b.sendOn || "") ? b.sendOn : "";
        const recipientEmail = clean(b.recipientEmail, 200);
        const meta = {
          type: "gift_voucher", voucher_code: code, theme: THEMES[b.theme] ? b.theme : "occasion",
          amount: String(amount), desc: clean(b.desc, 80) || "Towards lessons, boot camps or coaching",
          to: clean(b.to, 60) || "You", from: clean(b.from, 60), message: clean(b.message, 240),
          buyer_email: clean(b.buyerEmail, 200), buyer_name: clean(b.buyerName, 80), recipient_email: recipientEmail,
          send_on: recipientEmail ? iso : "", send_hour: recipientEmail && iso ? String(Math.min(21, Math.max(6, Number(b.sendHour) || 8))) : "",
          posted_card: b.postedCard ? "yes" : "no", post_to: b.postedCard ? clean(b.postTo, 480) : "",
          paid_by: ["Cash", "Bank transfer"].includes(b.paidBy) ? b.paidBy : "Cash",
          status: "Unused", balance: String(amount),
        };
        const rec = { metadata: meta, created: Math.floor(Date.now() / 1000) };
        await store.setJSON(code, rec);
        const link = origin + "/gift-vouchers/voucher?code=" + code;
        await deliver(rec, voucherFrom(meta, rec.created), link, null, saveToManual(store, code), { manual: true });
        return Response.json({ ok: true, code, link });
      }
      if (/^m:BD-[A-Z0-9-]{9}$/.test(b.id || "")) {
        const up = {};
        if (["Unused", "Part used", "Used", "Expired", "Cancelled", "Refunded"].includes(b.status)) { up.status = b.status; if (b.status === "Cancelled" || b.status === "Refunded") b.balance = 0; }
        if (b.balance !== undefined && !isNaN(Number(b.balance))) up.balance = String(Math.max(0, Number(b.balance)));
        if (b.note !== undefined) up.note = String(b.note).slice(0, 300);
        if (["To post", "Posted"].includes(b.cardStatus)) up.card_status = b.cardStatus;
        const store = await manualStore();
        await saveToManual(store, b.id.slice(2))(up);
        return Response.json({ ok: true });
      }
      if (!/^pi_[A-Za-z0-9]+$/.test(b.id || "")) return Response.json({ error: "id" }, { status: 400 });
      const form = {};
      if (["Unused", "Part used", "Used", "Expired", "Cancelled", "Refunded"].includes(b.status)) { form["metadata[status]"] = b.status; if (b.status === "Cancelled" || b.status === "Refunded") b.balance = 0; }
      if (b.balance !== undefined && !isNaN(Number(b.balance))) form["metadata[balance]"] = String(Math.max(0, Number(b.balance)));
      if (b.note !== undefined) form["metadata[note]"] = String(b.note).slice(0, 300);
      if (["To post", "Posted"].includes(b.cardStatus)) form["metadata[card_status]"] = b.cardStatus;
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
    // Map each payment to its checkout page so the tracker can open the voucher for printing
    const sess = {};
    let after = "";
    for (let i = 0; i < 10; i++) {
      const r = await stripe(`checkout/sessions?limit=100&status=complete${after ? "&starting_after=" + after : ""}`);
      for (const x of r.data) if (x.payment_intent) sess[x.payment_intent] = x.id;
      if (!r.has_more || !r.data.length) break;
      after = r.data[r.data.length - 1].id;
    }
    const rows = all.map((pi) => ({
      id: pi.id,
      ...voucherFrom(pi.metadata, pi.created),
      created: pi.created,
      buyerEmail: pi.metadata.buyer_email || "",
      status: pi.metadata.status || "Unused",
      balance: pi.metadata.balance || pi.metadata.amount,
      note: pi.metadata.note || "",
      viewLink: sess[pi.id] ? "/gift-vouchers/voucher?session_id=" + sess[pi.id] : "",
      delivery: pi.metadata.recipient_email ? (pi.metadata.recipient_email + (pi.metadata.send_on ? " on " + ukDate(pi.metadata.send_on) + (pi.metadata.send_hour ? " at " + hourLabel(pi.metadata.send_hour) : "") : "") + (pi.metadata.recipient_emailed === "yes" ? " (sent)" : " (not sent yet)")) : "Buyer only",
      paidBy: "Card",
    }));
    // Vouchers Joe issued for cash or bank transfer
    try {
      const store = await manualStore();
      const { blobs } = await store.list();
      for (const bl of blobs) {
        const rec = await store.get(bl.key, { type: "json" });
        if (!rec) continue;
        const m = rec.metadata;
        rows.push({ id: "m:" + bl.key, ...voucherFrom(m, rec.created), created: rec.created, buyerEmail: m.buyer_email || m.buyer_name || "",
          status: m.status || "Unused", balance: m.balance || m.amount, note: m.note || "", paidBy: m.paid_by || "Cash",
          viewLink: "/gift-vouchers/voucher?code=" + bl.key,
          delivery: m.recipient_email ? m.recipient_email + (m.send_on ? " on " + ukDate(m.send_on) + (m.send_hour ? " at " + hourLabel(m.send_hour) : "") : "") + (m.recipient_emailed === "yes" ? " (sent)" : " (not sent yet)") : "Buyer only" });
      }
    } catch (e) {}
    const now = Date.now() / 1000;
    for (const r of rows) { const d = new Date(r.created * 1000); d.setFullYear(d.getFullYear() + 1); r.pastExpiry = now > d.getTime() / 1000; }
    rows.sort((a, b) => b.created - a.created);
    return Response.json({ vouchers: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
};

export const config = { path: "/api/vouchers-admin" };
