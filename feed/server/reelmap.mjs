// For the reel's "where is this from" panel: every lecture infographic with the syllabus topics it covered
// (the topic links study.mjs's AI pass stored in lec_cards), so the panel can hang each picture on its topic node.
// Pictures come as the light 900 px copies (lthumb.mjs); the panel's viewer asks for the full one.
import fs from "node:fs";
import path from "node:path";

export function setupReelMap(app, db, {LECTURES}) {
  const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
  app.get("/api/lecture-pics", (_req, res) => {
    let lectures = [];
    try { lectures = JSON.parse(fs.readFileSync(path.join(LECTURES, "sem6_lectures.json"), "utf8")).lectures || []; } catch {}
    const links = new Map();
    try {
      for (const r of db.prepare("SELECT lecture, data FROM lec_cards WHERE data IS NOT NULL").all()) {
        try { links.set(r.lecture, JSON.parse(r.data).topics || []); } catch {}
      }
    } catch {}
    const pics = lectures.filter((l) => l.img).map((l) => ({
      file: l.file, subject: String(l.subject || "").toLowerCase(), no: l.no, title: l.title, sort: l.sort, time: l.time,
      topics: links.get(l.file) || [],
      img: `/lthumb/${enc(l.img)}?v=${l.img_v}&w=900`, img2: l.img2 ? `/lthumb/${enc(l.img2)}?v=${l.img2_v}&w=900` : null,
    }));
    res.setHeader("Cache-Control", "no-cache");
    res.json({pics});
  });
}
