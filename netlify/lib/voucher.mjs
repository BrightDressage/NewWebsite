// Shared helpers for gift vouchers. Stripe is called directly over its REST API (no npm packages needed).
// Netlify environment variables used:
//   STRIPE_SECRET_KEY        Joe's Stripe secret key (sk_live_...)            required
//   RESEND_API_KEY           Resend.com key for emailing vouchers             optional (without it, download only)
//   VOUCHER_FROM_EMAIL       e.g. "Bright Dressage <vouchers@brightdressage.com>" (a sender verified in Resend)
//   VOUCHER_ADMIN_PASSWORD   password for the voucher tracker page            required for /vouchers-admin

export const CARD_PRICE_PENCE = 999; // printed card, posted Royal Mail 1st Class
export const XMAS_POST_CUTOFF = "2026-12-19"; // last order date for Christmas delivery (Royal Mail 1st Class last posting Mon 21 Dec 2026)
export const NOTIFY_EMAIL = () => process.env.VOUCHER_NOTIFY_EMAIL || "brightdressage@gmail.com";
// Extra people told about every printed card to post (comma separated), e.g. Chris
export const CARD_NOTIFY = () => (process.env.VOUCHER_CARD_NOTIFY || "").split(",").map((x) => x.trim()).filter(Boolean);

export const THEMES = { christmas: "Christmas", birthday: "Birthday", occasion: "Special Occasion" };

export async function stripe(path, { method = "GET", form } = {}) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured");
  const res = await fetch("https://api.stripe.com/v1/" + path, {
    method,
    headers: { Authorization: "Bearer " + key, ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data.error && data.error.message) || "Stripe error");
  return data;
}

export function newCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = crypto.getRandomValues(new Uint8Array(8));
  const s = Array.from(b, (x) => A[x % A.length]).join("");
  return "BD-" + s.slice(0, 4) + "-" + s.slice(4);
}

export function expiryFrom(unixSeconds) {
  const d = new Date(unixSeconds * 1000);
  d.setFullYear(d.getFullYear() + 1);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
}

// Turn a paid PaymentIntent (or Checkout Session) metadata into the voucher shown to people
export function voucherFrom(meta, createdUnix) {
  return {
    code: meta.voucher_code,
    theme: meta.theme,
    design: meta.design || "ivory",
    amount: Number(meta.amount),
    desc: meta.desc,
    to: meta.to,
    from: meta.from,
    message: meta.message,
    recipientEmail: meta.recipient_email || "",
    sendOn: meta.send_on || "",
    sendHour: Number(meta.send_hour || 8),
    postedCard: meta.posted_card === "yes",
    postTo: meta.post_to || "",
    cardStatus: meta.card_status || (meta.posted_card === "yes" ? "To post" : ""),
    buyerEmailed: meta.emailed === "yes" || meta.buyer_emailed === "yes",
    recipientEmailed: meta.recipient_emailed === "yes",
    expires: expiryFrom(createdUnix),
    purchased: new Date(createdUnix * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }),
  };
}

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Today's date in the UK as YYYY-MM-DD, and the UK hour (deliveries go out from 8am)
export function londonNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
export function hourLabel(h) { h = Number(h) || 8; return (h % 12 || 12) + (h < 12 ? "am" : "pm"); }
export function prettyDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
// Is the recipient's email due? (no date = straight away; a date = from the chosen hour, UK time, that day)
export function recipientDue(v) {
  if (!v.recipientEmail || v.recipientEmailed) return false;
  if (!v.sendOn) return true;
  const n = londonNow();
  return v.sendOn < n.date || (v.sendOn === n.date && n.hour >= (v.sendHour || 8));
}

const SITE = "https://brightdressage.com";
const GREET = { christmas: "Merry Christmas", birthday: "Happy Birthday", occasion: "A Gift For You" };

function shell(v, inner, link) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#f4f1ea">
<div style="max-width:600px;margin:0 auto;background:#ffffff;font-family:Georgia,'Times New Roman',serif;color:#161616">
<div style="background:#0a0a0a;padding:22px 32px;text-align:center"><span style="font-size:15px;letter-spacing:5px;color:#ffffff">BRIGHT<span style="color:#c9a96e">DRESSAGE</span></span></div>
<img src="${SITE}/gift-vouchers/box-${esc(v.theme)}.jpg" alt="Your Bright Dressage gift voucher" width="600" style="display:block;width:100%;height:auto">
<div style="padding:34px 40px 10px">${inner}</div>
<div style="padding:0 40px 30px">
<table role="presentation" width="100%" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;border-top:1px solid #e6dccb;border-bottom:1px solid #e6dccb">
<tr><td style="padding:12px 0;color:#7d6230;font-size:11px;letter-spacing:2px">VALUE</td><td style="padding:12px 0;text-align:right"><b>£${esc(v.amount)}</b> · ${esc(v.desc)}</td></tr>
<tr><td style="padding:12px 0;color:#7d6230;font-size:11px;letter-spacing:2px;border-top:1px solid #f0e9dc">CODE</td><td style="padding:12px 0;text-align:right;border-top:1px solid #f0e9dc;letter-spacing:2px"><b>${esc(v.code)}</b></td></tr>
<tr><td style="padding:12px 0;color:#7d6230;font-size:11px;letter-spacing:2px;border-top:1px solid #f0e9dc">VALID UNTIL</td><td style="padding:12px 0;text-align:right;border-top:1px solid #f0e9dc">${esc(v.expires)}</td></tr>
</table>
<table role="presentation" align="center" style="margin:28px auto;border-collapse:collapse"><tr><td style="background:#0a0a0a;text-align:center"><a href="${esc(link)}" style="display:inline-block;padding:15px 26px;color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-size:13px;line-height:18px;letter-spacing:1.5px;font-weight:bold">VIEW AND DOWNLOAD</a></td></tr></table>
<p style="font-family:Arial,sans-serif;font-size:13px;line-height:1.6;color:#5f574c;margin:0">Redeem against lessons, boot camps, online coaching or clinics with Joseph Bright. Book at <a href="${SITE}/book" style="color:#7d6230">brightdressage.com/book</a> or WhatsApp 07771 365693, quoting the code. <a href="${SITE}/gift-vouchers#terms" style="color:#7d6230">Terms apply</a>.</p>
</div>
<div style="background:#0a0a0a;padding:18px 32px;text-align:center;font-family:Arial,sans-serif;font-size:11px;color:#9a948a">Bright Dressage · Cork Farm, Long Hill, Old Wives Lees, Canterbury, Kent CT4 8BN</div>
</div></body></html>`;
}

export function buyerEmailHTML(v, link) {
  const delivery = v.recipientEmail
    ? (v.sendOn ? `We'll email it to ${esc(v.to)} at ${esc(v.recipientEmail)} on <b>${esc(prettyDate(v.sendOn))} at ${esc(hourLabel(v.sendHour))}</b>.` : `We've also emailed it to ${esc(v.to)} at ${esc(v.recipientEmail)}.`)
    : `Download it below to print or forward to ${esc(v.to)}.`;
  const card = v.postedCard ? ` A printed card is also being posted to ${esc(v.postTo || "the address you gave")} by Royal Mail 1st Class.` : "";
  return shell(v, `<p style="font-size:30px;font-weight:300;margin:0 0 14px">Thank you for your order</p>
<p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#3d3830;margin:0">Your gift voucher for ${esc(v.to)} is ready. ${delivery}${card}</p>`, link);
}

export function recipientEmailHTML(v, link) {
  return shell(v, `<p style="font-style:italic;font-size:22px;color:#a8843f;margin:0 0 6px">${esc(GREET[v.theme] || GREET.occasion)}, ${esc(v.to)}</p>
<p style="font-size:30px;font-weight:300;margin:0 0 14px">A gift from ${esc(v.from || "someone special")}</p>
<p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#3d3830;margin:0">A Bright Dressage gift voucher for training with Grand Prix rider Joseph Bright.</p>
${v.message ? `<p style="font-style:italic;font-size:19px;line-height:1.5;color:#5f574c;margin:20px 0 0;padding-left:16px;border-left:2px solid #c9a96e">“${esc(v.message)}”</p>` : ""}`, link);
}

function htmlToText(h) {
  return h.replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g, "$2: $1").replace(/<(br|\/p|\/tr|\/div)[^>]*>/g, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&ldquo;|&rdquo;/g, '"').replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();
}

export async function sendEmail(to, subject, html) {
  const key = process.env.RESEND_API_KEY, from = process.env.VOUCHER_FROM_EMAIL;
  if (!key || !from || !to) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html, text: htmlToText(html), reply_to: NOTIFY_EMAIL() }),
  });
  return res.ok;
}

// Posting address from a Checkout Session (handles old and new Stripe field names)
export function addressFrom(session) {
  const sd = (session && ((session.collected_information && session.collected_information.shipping_details) || session.shipping_details)) || null;
  if (!sd || !sd.address) return "";
  const a = sd.address;
  return [sd.name, a.line1, a.line2, a.city, a.state, a.postal_code].filter(Boolean).join(", ").slice(0, 480);
}

function joeEmailHTML(v, link) {
  const row = (k, val) => `<tr><td style="padding:6px 12px 6px 0;color:#7d6230;font-size:12px;letter-spacing:1px">${k}</td><td style="padding:6px 0">${val}</td></tr>`;
  return `<div style="font-family:Arial,sans-serif;font-size:14px;color:#161616;max-width:560px">
<p style="font-size:18px;margin:0 0 12px"><b>New gift voucher: £${esc(v.amount)}</b>${v.postedCard ? " <b style=\"color:#8e1b22\">(CARD TO POST)</b>" : ""}</p>
<table style="border-collapse:collapse">${row("CODE", esc(v.code))}${row("VALUE", "£" + esc(v.amount) + " · " + esc(v.desc))}${row("OCCASION", esc(v.theme))}${row("TO / FROM", esc(v.to) + " / " + esc(v.from))}${row("BUYER", esc(v.buyerEmail))}${v.recipientEmail ? row("EMAIL TO", esc(v.recipientEmail) + (v.sendOn ? " on " + esc(prettyDate(v.sendOn)) + " at " + hourLabel(v.sendHour) : "")) : ""}${v.postedCard ? row("POST TO", "<b>" + esc(v.postTo || "see Stripe") + "</b>") : ""}</table>
${v.postedCard ? `<p style="margin:16px 0 0">Print the voucher on card and post it Royal Mail 1st Class: <a href="${esc(link)}">open the voucher to print</a>. Then mark it Posted in the tracker.</p>` : ""}
<p style="margin:16px 0 0"><a href="${SITE}/vouchers-admin">Open the voucher tracker</a></p></div>`;
}

// Send whatever is due for one paid voucher, and record it on the Stripe payment so nothing goes twice
// Send whatever is due for one voucher and record it, so nothing goes twice.
// rec.metadata holds the voucher fields; save(updates) stores changes (Stripe payment, or the manual voucher store).
export async function deliver(rec, v, link, session, save, opts = {}) {
  if (!process.env.RESEND_API_KEY) return v;
  const m = rec.metadata, up = {};
  v.buyerEmail = m.buyer_email || "";
  if (v.postedCard && !v.postTo && session) { v.postTo = addressFrom(session); if (v.postTo) up.post_to = v.postTo; }
  if (m.joe_notified !== "yes") {
    const to = [...(opts.manual ? [] : [NOTIFY_EMAIL()]), ...(v.postedCard ? CARD_NOTIFY() : [])];
    let ok = true;
    for (const t of to) ok = (await sendEmail(t, `${v.postedCard ? "CARD TO POST: " : ""}Gift voucher ${opts.manual ? "issued" : "sold"} £${v.amount} (${v.code})`, joeEmailHTML(v, link))) && ok;
    if (ok) up.joe_notified = "yes";
  }
  if (!v.buyerEmailed && m.buyer_email) {
    if (await sendEmail(m.buyer_email, `Your Bright Dressage gift voucher for ${v.to} (${v.code})`, buyerEmailHTML(v, link))) { up.buyer_emailed = "yes"; v.buyerEmailed = true; }
  }
  if (recipientDue(v)) {
    if (await sendEmail(v.recipientEmail, `A Bright Dressage gift voucher from ${v.from || "someone special"}`, recipientEmailHTML(v, link))) { up.recipient_emailed = "yes"; v.recipientEmailed = true; }
  }
  if (Object.keys(up).length) await save(up);
  return v;
}
export const saveToStripe = (piId) => (up) => stripe("payment_intents/" + piId, { method: "POST", form: Object.fromEntries(Object.entries(up).map(([k, x]) => ["metadata[" + k + "]", x])) });

// Vouchers Joe issues himself (paid by cash or bank transfer) live in a Netlify Blobs store, keyed by code
export async function manualStore() {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: "manual-vouchers", consistency: "strong" });
}
export const saveToManual = (store, code) => async (up) => {
  const rec = (await store.get(code, { type: "json" })) || { metadata: {} };
  Object.assign(rec.metadata, up);
  await store.setJSON(code, rec);
};
