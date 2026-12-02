// Starts a Stripe Checkout payment for a gift voucher. The voucher code is created here and stored
// on the payment, so every sale is recorded in Stripe even if the buyer closes the page.
import { stripe, newCode, THEMES, CARD_PRICE_PENCE, londonNow } from "../lib/voucher.mjs";

const PRESETS = { 55: "One private lesson", 110: "Two private lessons", 165: "Three private lessons", 220: "Four private lessons", 495: "One week boot camp" };
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

// Printed card posted by Royal Mail (+£9.99). Switched off Dec 2026 while print quality is sorted. Set to true to bring it back.
const POSTED_CARDS = false;

export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  let b;
  try { b = await req.json(); } catch { return Response.json({ error: "bad request" }, { status: 400 }); }

  const amount = Math.round(Number(b.amount));
  if (!(amount >= 25 && amount <= 1000)) return Response.json({ error: "amount" }, { status: 400 });
  const theme = THEMES[b.theme] ? b.theme : "occasion";
  const design = b.design === "rider" ? "rider" : "ivory";
  const email = clean(b.email, 200);
  const recipientEmail = clean(b.recipientEmail, 200);
  const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  if (!emailOk(email) || (recipientEmail && !emailOk(recipientEmail))) return Response.json({ error: "email" }, { status: 400 });

  const iso = /^\d{4}-\d{2}-\d{2}$/.test(b.sendOn || "") ? b.sendOn : "";
  const today = londonNow().date; // a date today or later; a time already passed today means it goes straight away
  const sendOn = recipientEmail && iso >= today ? iso : "";
  const desc = b.preset && PRESETS[amount] ? PRESETS[amount] : "Towards lessons, boot camps or coaching";
  const meta = {
    type: "gift_voucher",
    voucher_code: newCode(),
    theme,
    design,
    amount: String(amount),
    desc,
    to: clean(b.to, 60) || "You",
    from: clean(b.from, 60),
    message: clean(b.message, 240),
    buyer_email: email,
    recipient_email: recipientEmail,
    send_on: sendOn,
    send_hour: sendOn ? String(Math.min(21, Math.max(6, Math.round(Number(b.sendHour) || 8)))) : "",
    posted_card: POSTED_CARDS && b.postedCard ? "yes" : "no",
    status: "Unused",
    balance: String(amount),
  };
  const origin = new URL(req.url).origin;
  const form = {
    mode: "payment",
    customer_email: email,
    "payment_intent_data[receipt_email]": email, // Stripe sends its own payment receipt
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "gbp",
    "line_items[0][price_data][unit_amount]": String(amount * 100),
    "line_items[0][price_data][product_data][name]": `Bright Dressage Gift Voucher (${THEMES[theme]}) £${amount}`,
    "line_items[0][price_data][product_data][description]": desc,
    ...(POSTED_CARDS && b.postedCard ? {
      "line_items[1][quantity]": "1",
      "line_items[1][price_data][currency]": "gbp",
      "line_items[1][price_data][unit_amount]": String(CARD_PRICE_PENCE),
      "line_items[1][price_data][product_data][name]": "Printed gift card, posted Royal Mail 1st Class",
      "shipping_address_collection[allowed_countries][0]": "GB",
      "custom_text[shipping_address][message]": "Enter the address the printed card should be posted to.",
    } : {}),
    success_url: `${origin}/gift-vouchers/thank-you?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/gift-vouchers`,
  };
  for (const [k, v] of Object.entries(meta)) {
    form[`metadata[${k}]`] = v;
    form[`payment_intent_data[metadata][${k}]`] = v;
  }
  try {
    const s = await stripe("checkout/sessions", { method: "POST", form });
    return Response.json({ url: s.url });
  } catch (e) {
    return Response.json({ error: "checkout unavailable" }, { status: 502 });
  }
};

export const config = { path: "/api/voucher-checkout" };
