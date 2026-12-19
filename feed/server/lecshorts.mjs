// NotebookLM "Short" Video Overviews of your recorded lectures (made by the Lecture Recorder hub next to each
// lecture's audio as "<lecture>_Short.mp4", listed in sem6_lectures.json as `short`). They join the feed as your own
// vertical videos, hung on the syllabus topic the lecture covered (study.mjs's lec_cards link), and play from
// /media/lshort-<id>.mp4 (the id hides the folder path, like the rest of /media).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const idOf = (rel) => "lshort-" + crypto.createHash("sha1").update(rel).digest("hex").slice(0, 10);

export function setupLecShorts(app, db, {LECTURES}) {
  const files = new Map(); // id -> absolute path (the MP4, and its poster JPG)

  function list() {
    let lectures = [];
    try { lectures = JSON.parse(fs.readFileSync(path.join(LECTURES, "sem6_lectures.json"), "utf8")).lectures || []; } catch {}
    return lectures.filter((l) => l.short);
  }
  function topicsOf(file) {
    try {
      const r = db.prepare("SELECT data FROM lec_cards WHERE lecture = ?").get(file);
      const d = r && JSON.parse(r.data);
      if (!d) return [];
      // the topic most of its flashcards are about first, then the rest of the lecture's topics
      const n = new Map();
      for (const c of d.cards || []) if (c.topic) n.set(c.topic, (n.get(c.topic) || 0) + 1);
      return [...new Set([...[...n].sort((a, b) => b[1] - a[1]).map((x) => x[0]), ...(d.topics || [])])];
    } catch { return []; }
  }

  /** Adds the lecture Shorts to /api/clips' data: one own "video" each, with one clip. */
  function addTo(d) {
    const byId = new Map(d.topics.map((t) => [t.id, t]));
    for (const l of list()) {
      const id = idOf(l.short), subject = String(l.subject || "").toLowerCase();
      files.set(id + ".mp4", path.join(LECTURES, l.short));
      if (l.short_poster) files.set(id + ".jpg", path.join(LECTURES, l.short_poster));
      const tops = topicsOf(l.file).filter((t) => byId.has(t));
      const t = byId.get(tops[0]) || d.topics.find((x) => x.subject === subject && x.unit === 1);
      if (!t) continue;   // no syllabus topics for this subject yet
      const secs = +l.short_secs || 60, vid = "lec:" + id;
      let published = null;
      try { published = fs.statSync(path.join(LECTURES, l.short)).mtimeMs; } catch { continue; }
      const title = `${l.subject} L${String(l.no).padStart(2, "0")} · ${l.title}`;
      d.videos[vid] = {file: id + ".mp4", title, subject: t.subject, unit: t.unit, kind: "lecture", available: true, duration: secs, published};
      d.clips.push({
        id, video: vid, scene: "", topic: t.id, subject: t.subject, unit: t.unit, kind: "full", start: 0, end: secs, part: 1, parts: 1,
        title, line: `From your ${l.date} lecture · NotebookLM short`, thumb: l.short_poster ? id + ".jpg" : null, w: 9, h: 16, lecture: l.file,
        // published on your channel: the app plays it from YouTube (works on mobile data, nothing stored)
        // a Short scheduled to go public is private until then (14 Dec 2026): play the local file meanwhile
        ...(l.short_yt && !(+l.short_yt_pub > Date.now() / 1000) ? {yt: {id: l.short_yt, channel: "my channel", w: 9, h: 16, thumb: `https://i.ytimg.com/vi/${l.short_yt}/hqdefault.jpg`,
          score: 0, own: true, published}} : {}),
      });
    }
    return d;
  }

  // YouTube Studio (in your Chrome) fetches the MP4 from here to upload it (the hub's YouTube step):
  // allow that one origin, including Chrome's Private Network Access preflight for a public page -> localhost
  const STUDIO = "https://studio.youtube.com";
  const cors = (req, res) => {
    if (req.headers.origin !== STUDIO) return;
    res.setHeader("Access-Control-Allow-Origin", STUDIO);
    res.setHeader("Access-Control-Allow-Private-Network", "true");
    res.setHeader("Vary", "Origin");
  };
  app.options("/media/:name", (req, res, next) => {
    if (!/^lshort-/.test(req.params.name) || req.headers.origin !== STUDIO) return next();
    cors(req, res);
    res.setHeader("Access-Control-Allow-Methods", "GET");
    res.sendStatus(204);
  });
  const send = (req, res, next) => {
    if (!/^lshort-/.test(req.params.name)) return next();
    cors(req, res);
    if (!files.has(req.params.name)) for (const l of list()) {   // e.g. right after a restart
      files.set(idOf(l.short) + ".mp4", path.join(LECTURES, l.short));
      if (l.short_poster) files.set(idOf(l.short) + ".jpg", path.join(LECTURES, l.short_poster));
    }
    const f = files.get(req.params.name);
    if (!f) return res.sendStatus(404);
    res.sendFile(f, {acceptRanges: true, maxAge: "1d"}, (e) => e && !res.headersSent && res.sendStatus(404));
  };
  app.get("/media/:name", send);
  app.get("/thumbs/:name", send);
  /** Which syllabus unit a lecture covered (for its YouTube playlist): the unit most of its topics are in. */
  function unitOf(file, d) {
    const byId = new Map(d.topics.map((t) => [t.id, t]));
    const tops = topicsOf(file).map((t) => byId.get(t)).filter(Boolean);
    if (!tops.length) return null;
    const n = new Map();
    for (const t of tops) n.set(t.unit, (n.get(t.unit) || 0) + 1);
    const unit = [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    const subject = tops[0].subject, u = d.units.find((x) => x.subject === subject && x.unit === unit);
    return {subject, unit, unitName: u?.name || "", subjectName: u?.subjectName || subject.toUpperCase(), code: u?.code || ""};
  }
  return {addTo, list, idOf, unitOf};
}
