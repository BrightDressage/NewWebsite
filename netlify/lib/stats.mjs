// Site visit counter. Cookieless: no personal data is stored.
// Each page view is one small record in Netlify Blobs under v/<YYYY-MM-DD>/...
export async function statsStore() {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: "stats", consistency: "strong" });
}
export const ukDay = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|pingdom|uptime|python|curl|wget/i;
export const isBot = (ua) => !ua || BOT.test(ua);

// Work out where a visit came from: tagged link first, then the app or referring site.
export function sourceOf({ utm, ref, ua, fbclid, gclid }) {
  const u = String(utm || "").toLowerCase().trim();
  if (u) {
    if (/^(fb|facebook)/.test(u)) return "Facebook";
    if (/^(ig|insta)/.test(u)) return "Instagram";
    if (/whatsapp|wa$/.test(u)) return "WhatsApp";
    if (/tiktok/.test(u)) return "TikTok";
    if (/email|newsletter|mail/.test(u)) return "Email";
    return u.charAt(0).toUpperCase() + u.slice(1, 30);
  }
  if (/Instagram/i.test(ua || "")) return "Instagram";
  if (/FBAN|FBAV|FB_IAB/i.test(ua || "") || fbclid) return "Facebook";
  if (gclid) return "Google Ads";
  let host = "";
  try { host = new URL(ref).hostname.replace(/^www\./, ""); } catch (e) {}
  if (!host) return "Direct";
  if (/brightdressage\.com$/.test(host)) return "";
  if (/facebook\.com$|fb\.com$|fb\.me$/.test(host)) return "Facebook";
  if (/instagram\.com$/.test(host)) return "Instagram";
  if (/^google\.|\.google\./.test(host) || host === "google.com") return "Google";
  if (/bing\.com$/.test(host)) return "Bing";
  if (/tiktok\.com$/.test(host)) return "TikTok";
  if (/youtube\.com$/.test(host)) return "YouTube";
  if (/whatsapp/.test(host)) return "WhatsApp";
  if (/brightlivery\.co\.uk$/.test(host)) return "Bright Livery";
  return host.slice(0, 40);
}
