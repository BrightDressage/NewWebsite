// Each overseas coaching page is only shown to riders in its own region:
//   /online-coaching-usa    -> United States and Canada
//   /online-coaching-europe -> Europe (not the UK)
// Everyone else is sent to the main Online Coaching page. Search engine crawlers are let through so both pages
// stay on Google. Chris and Joe can view both by opening a page once with ?preview=joe (remembered for a year).
const AMERICA = new Set(["US", "CA"]);
const EUROPE = new Set(["IE","FR","DE","NL","BE","LU","CH","AT","IT","ES","PT","DK","SE","NO","FI","IS","LI","MC","AD","SM","VA","MT","CY","GR","PL","CZ","SK","HU","SI","HR","RO","BG","EE","LV","LT","RS","BA","ME","MK","AL","XK","MD","UA","GI","IM","JE","GG","FO"]);
const CRAWLER = /Googlebot|Google-InspectionTool|GoogleOther|AdsBot-Google|bingbot|BingPreview|DuckDuckBot|Applebot|YandexBot/i;

export default async (request, context) => {
  const url = new URL(request.url);
  if (url.searchParams.get("preview") === "joe") {
    const res = await context.next();
    const out = new Response(res.body, res);
    out.headers.append("Set-Cookie", "bd_preview=1; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
    out.headers.set("Cache-Control", "private, no-store");
    return out;
  }
  if (/(?:^|;\s*)bd_preview=1/.test(request.headers.get("cookie") || "")) return;
  if (CRAWLER.test(request.headers.get("user-agent") || "")) return;
  const country = (context.geo && context.geo.country && context.geo.country.code) || "";
  const allowed = url.pathname.startsWith("/online-coaching-usa") ? AMERICA : EUROPE;
  if (!allowed.has(country)) return Response.redirect(new URL("/online-coaching", url), 302);
};

export const config = {
  path: ["/online-coaching-usa", "/online-coaching-usa.html", "/online-coaching-europe", "/online-coaching-europe.html"],
};
