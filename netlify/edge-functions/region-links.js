// Removes the links to the overseas coaching pages before the page leaves the server, so visitors outside
// those regions never receive them (not just hidden on screen):
//   USA page link    -> only sent to visitors in the US and Canada
//   Europe page link -> only sent to visitors in Europe (not the UK)
// Search engine crawlers and anyone who has opened ?preview=joe get the full page.
const AMERICA = new Set(["US", "CA"]);
const EUROPE = new Set(["IE","FR","DE","NL","BE","LU","CH","AT","IT","ES","PT","DK","SE","NO","FI","IS","LI","MC","AD","SM","VA","MT","CY","GR","PL","CZ","SK","HU","SI","HR","RO","BG","EE","LV","LT","RS","BA","ME","MK","AL","XK","MD","UA","GI","IM","JE","GG","FO"]);
const CRAWLER = /Googlebot|Google-InspectionTool|GoogleOther|AdsBot-Google|bingbot|BingPreview|DuckDuckBot|Applebot|YandexBot/i;

export function stripLinks(html, keepUSA, keepEurope) {
  const drop = [];
  if (!keepUSA) drop.push("/online-coaching-usa");
  if (!keepEurope) drop.push("/online-coaching-europe");
  if (!drop.length) return html;
  return html.split("\n").map((line) => {
    if (!drop.some((d) => line.includes('href="' + d))) return line;
    if (line.includes('class="svc-abroad"')) {
      // "Outside the UK? USA · Europe": keep whichever link this visitor may see
      let l = line;
      for (const d of drop) l = l.replace(new RegExp('\\s*(<span>·</span>\\s*)?<a href="' + d + '"[^>]*>[^<]*</a>'), "");
      l = l.replace(/\?\s*<span>·<\/span>\s*/, "? ");
      return /<a href=/.test(l) ? l : null;
    }
    return null; // footer links and "Riding in the US?" style lines are removed whole
  }).filter((l) => l !== null).join("\n");
}

export default async (request, context) => {
  if (/(?:^|;\s*)bd_preview=1/.test(request.headers.get("cookie") || "")) return;
  if (new URL(request.url).searchParams.get("preview") === "joe") return;
  if (CRAWLER.test(request.headers.get("user-agent") || "")) return;
  const res = await context.next();
  if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
  const country = (context.geo && context.geo.country && context.geo.country.code) || "";
  const html = stripLinks(await res.text(), AMERICA.has(country), EUROPE.has(country));
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  headers.set("Cache-Control", "private, no-store");
  return new Response(html, { status: res.status, headers });
};

export const config = { path: ["/", "/index.html", "/online-coaching", "/online-coaching.html"] };
