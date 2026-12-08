// Runs automatically after every successful publish. Tells Bing (and the AI tools that search through it,
// such as ChatGPT and Copilot) about every page in the sitemap straight away, using IndexNow.
// The key file /0eb73970ce847d1f3f3c58f9f4f1d624.txt proves the site is ours.
const KEY = "0eb73970ce847d1f3f3c58f9f4f1d624";
const HOST = "brightdressage.com";

export default async () => {
  try {
    const xml = await (await fetch("https://" + HOST + "/sitemap.xml")).text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()).filter((u) => u.startsWith("https://" + HOST));
    if (!urls.length) return new Response("no urls");
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: "https://" + HOST + "/" + KEY + ".txt", urlList: urls }),
    });
    return new Response("indexnow " + res.status + " for " + urls.length + " pages");
  } catch (e) {
    return new Response("indexnow error");
  }
};
