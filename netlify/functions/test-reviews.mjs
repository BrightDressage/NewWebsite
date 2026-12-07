// Joe's Test Reviews list (password protected, same password as the Register).
//   GET                                  -> every review
//   POST {action:"feedback-start", id, size, type, name}   before uploading Joe's recording
//   POST {action:"feedback-done", id}                       after the last piece is uploaded
//   POST {action:"send", id, note}                          emails the rider their private link
//   POST {action:"status", id, status}                      e.g. back to "To review"
//   POST {action:"delete", id}                              removes the review and its videos
import { CHUNK, MAX_BYTES, reviewStore, mediaStore, getReview, saveReview, sendFeedback, adminOk, clean, deleteMedia, markPaid } from "../lib/testreview.mjs";

const json = (o, status = 200) => Response.json(o, { status, headers: { "Cache-Control": "no-store" } });

export default async (req) => {
  if (!adminOk(req)) return json({ error: "unauthorised" }, 401);
  try {
    if (req.method === "GET") {
      const st = await reviewStore();
      const { blobs } = await st.list();
      const all = (await Promise.all(blobs.map((b) => st.get(b.key, { type: "json" })))).filter((r) => r && r.status !== "Uploading");
      all.sort((a, b) => (b.paidAt || b.created) - (a.paidAt || a.created));
      return json({ reviews: all });
    }
    const b = await req.json();
    const r = await getReview(b.id);
    if (!r) return json({ error: "missing" }, 404);
    if (b.action === "feedback-start") {
      const size = Math.floor(Number(b.size));
      if (!(size > 0 && size <= MAX_BYTES)) return json({ error: "size" }, 400);
      if (r.feedback) await deleteMedia(r.id, "feedback");
      r.feedback = null;
      r.feedbackPending = { size, type: clean(b.type, 60) || "video/mp4", name: clean(b.name, 120), parts: Math.ceil(size / CHUNK) };
      await saveReview(r);
      return json({ chunk: CHUNK, parts: r.feedbackPending.parts });
    }
    if (b.action === "feedback-done") {
      if (!r.feedbackPending) return json({ error: "nothing" }, 400);
      const { blobs } = await (await mediaStore()).list({ prefix: `${r.id}/feedback/` });
      if (blobs.length !== r.feedbackPending.parts) return json({ error: "incomplete" }, 409);
      r.feedback = { ...r.feedbackPending, uploaded: true, at: Date.now() };
      r.feedbackPending = null;
      await saveReview(r);
      return json({ review: r });
    }
    if (b.action === "send") {
      if (!r.feedback) return json({ error: "no recording" }, 400);
      r.joeNote = clean(b.note, 2000);
      await sendFeedback(r);
      return json({ review: r });
    }
    if (b.action === "mark-paid") { await markPaid(r, b.paid || ""); return json({ review: r }); }
    if (b.action === "status") {
      if (!["To review", "Done"].includes(b.status)) return json({ error: "status" }, 400);
      r.status = b.status; await saveReview(r); return json({ review: r });
    }
    if (b.action === "delete") {
      await deleteMedia(r.id);
      await (await reviewStore()).delete(r.id);
      return json({ ok: true });
    }
    return json({ error: "action" }, 400);
  } catch (e) {
    return json({ error: "unavailable" }, 502);
  }
};

export const config = { path: "/api/test-reviews" };
