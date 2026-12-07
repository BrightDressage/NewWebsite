// Test Reviews: a rider uploads a test video (up to 10 minutes), pays, and Joe sends back a screen recording
// with his voice over. Everything is stored with the website (Netlify Blobs), nothing goes through YouTube or Dropbox.
// Videos are uploaded and played back in 4 MB pieces, because website functions can only send or receive small amounts at once.
import { sendEmail } from "./voucher.mjs";
const NOTIFY_EMAIL = () => process.env.TEST_REVIEW_NOTIFY_EMAIL || "info@brightdressage.com";
import { regStore, newId } from "./register.mjs";

export const CHUNK = 4 * 1024 * 1024;
export const PRICES = { gbp: { amount: 40, label: "£40" }, usd: { amount: 55, label: "$55" } };
export const TURNAROUND = "5 working days";
export const MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
export const KINDS = ["video", "sheet", "feedback"];
const SITE = "https://brightdressage.com";

export async function reviewStore() {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: "test-reviews", consistency: "strong" });
}
export async function mediaStore() {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: "test-review-media", consistency: "strong" });
}
export const secret = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, "0")).join("");
export const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const adminOk = (req) => {
  const pw = process.env.ADMIN_PASSWORD || process.env.VOUCHER_ADMIN_PASSWORD;
  return !!pw && req.headers.get("x-admin-password") === pw;
};
export const ukDate = (t) => (t ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }) : "");

export async function getReview(id) {
  if (!/^tr[a-z0-9]{6,20}$/.test(String(id || ""))) return null;
  return (await reviewStore()).get(id, { type: "json" });
}
export async function saveReview(r) { r.updated = Date.now(); await (await reviewStore()).setJSON(r.id, r); return r; }

export async function deleteMedia(id, kind) {
  const m = await mediaStore();
  const { blobs } = await m.list({ prefix: id + "/" + (kind ? kind + "/" : "") });
  for (const b of blobs) await m.delete(b.key);
}

// Public view of a review for the rider's feedback page (no contact details)
export function publicView(r) {
  return { id: r.id, name: (r.name || "").split(" ")[0], test: r.test, horse: r.horse, status: r.status,
    sentAt: r.sentAt || 0, hasFeedback: !!(r.feedback && r.feedback.parts), hasSheet: !!(r.sheet && r.sheet.parts), note: r.joeNote || "" };
}

function shell(inner) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#f4f1ea">
<div style="max-width:600px;margin:0 auto;background:#ffffff;font-family:Georgia,'Times New Roman',serif;color:#161616">
<div style="background:#0a0a0a;padding:22px 32px;text-align:center"><span style="font-size:15px;letter-spacing:5px;color:#ffffff">BRIGHT<span style="color:#c9a96e">DRESSAGE</span></span></div>
<div style="padding:34px 40px 30px">${inner}</div>
<div style="background:#0a0a0a;padding:18px 32px;text-align:center;font-family:Arial,sans-serif;font-size:11px;color:#9a948a">Bright Dressage · Cork Farm, Long Hill, Old Wives Lees, Canterbury, Kent CT4 8BN</div>
</div></body></html>`;
}
const btn = (href, label) => `<table role="presentation" align="center" style="margin:26px auto;border-collapse:collapse"><tr><td style="background:#0a0a0a;text-align:center"><a href="${esc(href)}" style="display:inline-block;padding:15px 26px;color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-size:13px;letter-spacing:1.5px;font-weight:bold">${label}</a></td></tr></table>`;
const p = (t) => `<p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#3d3830;margin:0 0 12px">${t}</p>`;

export const feedbackLink = (r) => `${SITE}/feedback?id=${r.id}&k=${r.key}`;

// When a payment is confirmed: mark it, add the rider to Joe's Client Register, email Joe and the rider. Safe to run twice.
export async function markPaid(r, paidAmount) {
  if (r.status !== "Awaiting payment") return r;
  r.status = "To review";
  r.paidAt = Date.now();
  if (paidAmount) r.paid = paidAmount;
  await saveReview(r);
  try { await addToRegister(r); } catch (e) {}
  try {
    await sendEmail(NOTIFY_EMAIL(), `New Test Review: ${r.name} (${r.test || "test"})`, shell(
      `<p style="font-size:26px;font-weight:300;margin:0 0 14px">New Test Review</p>` +
      p(`<b>${esc(r.name)}</b> · ${esc(r.email)}${r.phone ? " · " + esc(r.phone) : ""}`) +
      p(`<b>Test:</b> ${esc(r.test)}<br><b>Horse:</b> ${esc(r.horse)}<br><b>Paid:</b> ${esc(r.paid || "")}`) +
      (r.notes ? p(`<b>What they want help with:</b> ${esc(r.notes)}`) : "") +
      btn(`${SITE}/test-reviews#${r.id}`, "OPEN IN TEST REVIEWS")));
  } catch (e) {}
  try {
    await sendEmail(r.email, "Your Test Review with Joseph Bright", shell(
      `<p style="font-size:28px;font-weight:300;margin:0 0 14px">Thank you, ${esc((r.name || "").split(" ")[0])}</p>` +
      p(`Joe has your test video${r.test ? " (" + esc(r.test) + ")" : ""}. He will watch it through and send you a recorded review with his voice over within ${TURNAROUND}.`) +
      p("We will email you a private link as soon as it is ready. If you have any questions in the meantime, just reply to this email.")));
  } catch (e) {}
  return r;
}

export async function sendFeedback(r) {
  const ok = await sendEmail(r.email, "Your Test Review from Joseph Bright is ready", shell(
    `<p style="font-size:28px;font-weight:300;margin:0 0 14px">Your review is ready</p>` +
    p(`Hi ${esc((r.name || "").split(" ")[0])}, Joe has watched your ${esc(r.test || "test")}${r.horse ? " on " + esc(r.horse) : ""} and recorded his feedback for you.`) +
    btn(feedbackLink(r), "WATCH YOUR REVIEW") +
    p("This link is private to you. Please do not share it.")));
  if (!ok) throw new Error("email");
  r.status = "Done";
  r.sentAt = Date.now();
  await saveReview(r);
  try {
    const store = await regStore("client");
    const rec = r.clientId ? await store.get(r.clientId, { type: "json" }) : null;
    if (rec) { (rec.log = rec.log || []).push({ id: newId("a"), t: "Test Review", d: Date.now(), p: `Test Review sent: ${r.test || "test"}${r.horse ? " on " + r.horse : ""}. Link: ${feedbackLink(r)}` }); rec.updated = Date.now(); await store.setJSON(rec.id, rec); }
  } catch (e) {}
  return r;
}

async function addToRegister(r) {
  const store = await regStore("client");
  const email = (r.email || "").toLowerCase();
  let rec = null;
  if (email) {
    const { blobs } = await store.list();
    for (const b of blobs) { const x = await store.get(b.key, { type: "json" }); if (x && (x.email || "").toLowerCase() === email) { rec = x; break; } }
  }
  const now = Date.now();
  const entry = { id: newId("a"), t: "Test Review", d: now, p: `Test Review paid (${r.paid || ""}): ${r.test || ""}${r.horse ? " on " + r.horse : ""}${r.notes ? ". Wants help with: " + r.notes : ""}` };
  if (rec) {
    (rec.log = rec.log || []).push(entry);
    if (!rec.phone && r.phone) rec.phone = r.phone;
    if (!rec.horse && r.horse) rec.horse = r.horse;
    rec.updated = now;
  } else {
    rec = { id: newId(), created: now, updated: now, name: r.name || "Test Review client", phone: r.phone || "", email, location: r.country || "",
      source: "Website enquiry", status: "Prospect", horse: r.horse || "", services: "Test Review", log: [entry] };
  }
  await store.setJSON(rec.id, rec);
  r.clientId = rec.id;
  await saveReview(r);
}
