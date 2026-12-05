// The USA and Europe coaching pages are for overseas riders. Visitors in the UK are sent to the main
// Online Coaching page instead. Chris and Joe can still view them by opening the page once with ?preview=joe,
// which remembers their device for a year.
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
  const country = context.geo && context.geo.country && context.geo.country.code;
  if (country === "GB") return Response.redirect(new URL("/online-coaching", url), 302);
};

export const config = {
  path: ["/online-coaching-usa", "/online-coaching-usa.html", "/online-coaching-europe", "/online-coaching-europe.html"],
};
