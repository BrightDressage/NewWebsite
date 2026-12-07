// Plays a Test Review video (or shows the score sheet) from its stored 4 MB pieces.
// Browsers ask for videos a range at a time, so each answer is at most one piece.
import { CHUNK, mediaStore, getReview } from "../lib/testreview.mjs";

export default async (req) => {
  const u = new URL(req.url), f = u.searchParams.get("f");
  const r = await getReview(u.searchParams.get("id"));
  if (!r || u.searchParams.get("k") !== r.key || !["video", "sheet", "feedback"].includes(f) || !r[f] || !r[f].parts) return new Response("Not found", { status: 404 });
  const info = r[f], size = info.size;
  const m = await mediaStore();
  const head = { "Content-Type": info.type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "X-Robots-Tag": "noindex" };
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
  let start = 0, end = size - 1, partial = false;
  if (range) {
    partial = true;
    if (range[1] === "" && range[2]) { start = Math.max(0, size - Number(range[2])); }
    else { start = Number(range[1] || 0); if (range[2]) end = Math.min(size - 1, Number(range[2])); }
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { ...head, "Content-Range": `bytes */${size}` } });
  }
  const idx = Math.floor(start / CHUNK);
  const chunkEnd = Math.min(size - 1, (idx + 1) * CHUNK - 1);
  if (!partial && size > CHUNK) partial = true; // too big to send in one go: send the first piece as a range
  end = Math.min(end, chunkEnd);
  const buf = await m.get(`${r.id}/${f}/${idx}`, { type: "arrayBuffer" });
  if (!buf) return new Response("Not found", { status: 404 });
  const body = buf.slice(start - idx * CHUNK, end - idx * CHUNK + 1);
  if (!partial) return new Response(body, { status: 200, headers: { ...head, "Content-Length": String(body.byteLength) } });
  return new Response(body, { status: 206, headers: { ...head, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(body.byteLength) } });
};

export const config = { path: "/api/test-review-media" };
