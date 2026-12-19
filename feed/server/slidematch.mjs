// Which of the faculty's slides a recorded lecture covered (owner's request, 18 Dec 2026: "below the infographic I can
// see the slides"). Nobody writes this down, so it is worked out from the words: what NotebookLM wrote about the lecture
// (title, topics, summary, mind map, flashcards) against the words on each slide and in the e-note's outline
// (data/ums/mindmap: mindmap.json + text.json). A part of the outline is taken whole, so the slides stay in order.
// GET /api/lecture-slides → {slides: {"<lecture file>": {deck, title, unit, pages: [22, …], parts: ["…"]}}}
import fs from "node:fs";
import path from "node:path";

const STOP = new Set(("this that with from their which these those then than they them into also such each lecture recording explains discusses covers "
  + "session using used based about between including various what when where does will have been must only more most other over your example examples "
  + "unit part introduction design darshan university engineering civil department prof structure structures reinforced concrete building utilities management "
  + "basic architectural entrepreneurship professional practice valuation class student students teacher exam slide notes find given calculate calculation").split(/\s+/));
const words = (s) => (String(s || "").toLowerCase().match(/[a-z][a-z0-9]{3,}/g) || [])
  .map((w) => w.replace(/ies$/, "y").replace(/(ing|ed|es|s)$/, (m, _g, i) => (i > 3 ? "" : m))).filter((w) => !STOP.has(w));
const nodeText = (n) => n ? [n.t, ...(n.c || []).map(nodeText)].join(" | ") : "";

/** weighted words of a lecture: what it is called says more than one flashcard does */
function lectureWords(l) {
  const w = new Map();
  const add = (text, k) => { for (const x of new Set(words(text))) w.set(x, (w.get(x) || 0) + k); };
  add(l.title, 3); add((l.topics || []).join(" "), 3); add(l.summary, 1); add(nodeText(l.mindmap), 1.5);
  add((l.cards || []).map((c) => `${c.q} ${c.a}`).join(" "), 1);
  return w;
}

/** the outline's smallest parts, in slide order: {t, p: [first, last], path} */
function leaves(n, trail = []) {
  const here = [...trail, n.t];
  if (!n.c?.length) return n.p && n.deck ? [{t: n.t, deck: n.deck, p: n.p, path: here.slice(1)}] : [];
  return n.c.flatMap((c) => leaves(c, here));
}

const SKIP = /^(summary|references?|reference books|thank|syllabus|course outcomes|is codes)/i;
const MIN = 9, SHARE = 0.55;   // below MIN the lecture and the slides only share a few everyday words: show nothing

/** {"<lecture file>": {deck, title, unit, pages, parts}} for every lecture whose slides are on the Mac */
export function matchSlides(lectures, mm, text) {
  const out = {};
  for (const [sid, sub] of Object.entries(mm.subjects || {})) {
    const parts = Object.entries(sub.units || {}).filter(([u]) => Number(u) > 0)   // unit 0: the syllabus talk, not teaching slides
      .flatMap(([u, x]) => leaves(x.tree).map((p) => ({...p, unit: Number(u)})));
    const mine = lectures.filter((l) => String(l.subject).toLowerCase() === sid);
    if (!parts.length || !mine.length) continue;
    for (const p of parts) {
      const pages = (text[p.deck] || []).slice(p.p[0] - 1, p.p[1]);
      p.head = new Set(words(p.path.slice(-2).join(" ")));
      p.body = new Set(words(pages.map((s) => s.map((x) => x[0]).join(" ")).join(" ")));
    }
    const df = new Map();
    for (const p of parts) for (const w of new Set([...p.head, ...p.body])) df.set(w, (df.get(w) || 0) + 1);
    const idf = (w) => Math.log(1 + parts.length / (df.get(w) || parts.length));
    const sure = new Map();
    for (const l of mine) {
      const lw = lectureWords(l);
      const sc = parts.map((p) => {
        if (SKIP.test(p.t)) return 0;
        let s = 0;
        for (const [w, k] of lw) s += k * idf(w) * (p.head.has(w) ? 1.6 : p.body.has(w) ? 1 : 0);
        return s / Math.pow(40 + p.body.size, 0.45);
      });
      const top = Math.max(...sc);
      if (top < MIN) continue;
      // a class goes through slides in order: the good parts next to each other (one weak part between is fine) are one run
      const runs = [];
      sc.forEach((s, i) => {
        if (s < top * SHARE) return;
        const r = runs[runs.length - 1];
        if (r && i - r.to <= 2 && parts[i].deck === parts[r.to].deck) { r.to = i; r.sum += s; }
        else runs.push({from: i, to: i, sum: s});
      });
      const best = runs.reduce((a, b) => (b.sum > a.sum ? b : a));
      const take = parts.slice(best.from, best.to + 1), pages = new Set();
      // what the lecture is called must be what those slides are about: a class on rules, files or business shares words
      // with many slides, but its title doesn't
      const tw = [...new Set(words(l.title))], on = new Set(take.flatMap((p) => [...p.head, ...p.body]));
      const hit = tw.filter((w) => on.has(w)).length;
      if (tw.length && hit / tw.length < 0.5) continue;
      for (const p of take) for (let n = p.p[0]; n <= p.p[1]; n++) pages.add(n);
      const d = mm.decks[take[0].deck] || {};
      out[l.file] = {deck: take[0].deck, title: d.name || d.title || "", total: d.pages || 0, unit: take[0].unit,
        pages: [...pages].sort((a, b) => a - b), parts: take.map((p) => p.t)};
      sure.set(l.file, top);
    }
    // slides are taught in order: if a later class, matched better, only got to much earlier slides of the same deck, this one is wrong
    for (const l of mine) {
      const x = out[l.file];
      if (x && mine.some((m) => { const y = out[m.file]; return y && y.deck === x.deck && m.sort > l.sort && x.pages[0] - y.pages[0] >= 15 && sure.get(m.file) > sure.get(l.file); })) delete out[l.file];
    }
  }
  return out;
}

export function setupSlideMatch(app, {DATA, LECTURES}) {
  const MM = path.join(DATA, "ums", "mindmap");
  const F = [path.join(LECTURES, "sem6_lectures.json"), path.join(MM, "mindmap.json"), path.join(MM, "text.json")];
  let cache = {key: "", v: {}};
  function slides() {
    try {
      const key = F.map((f) => fs.statSync(f).mtimeMs).join("|");
      if (key !== cache.key) {
        const [l, m, t] = F.map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
        cache = {key, v: matchSlides(l.lectures || [], m, t)};
      }
    } catch (e) { if (e.code !== "ENOENT") console.error("slides of a lecture:", e.message); }
    return cache.v;
  }
  app.get("/api/lecture-slides", (_req, res) => { res.setHeader("Cache-Control", "no-cache"); res.json({slides: slides()}); });
  return slides;
}
