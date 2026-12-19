// What the Galaxy Watch app shows (owner's request, 18 Dec 2026), made small for a 438 px round screen and a Bluetooth link.
// The watch never talks to anything by itself: it asks the phone app (or this Mac, on the same Wi-Fi) for one named file
// when a screen is opened, and keeps it. Names carry a version, so a picture or video already on the watch is never sent again.
//   /watch/home.json           timetable day by day, tasks, tests, subjects, units with their score, the list of lectures
//   /watch/unit-drcs-1.json    one unit's mind map
//   /watch/lec-<id>.json       one lecture: summary, topics, slides
//   /watch/img-… .webp  sl-… .webp  sh-… .mp4   an infographic, a slide, a Short (270 px wide, about 1.5 MB, made on first use)
//   /watch/sum1.json, sum1-….mp4               Sum 1's moving drawings (scripts/watch/render_sum1.py)
//   /watch/index.json          the names the phone copies ahead, so the watch also works in college
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {execFile} from "node:child_process";

const FFMPEG = ["/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg"].find((f) => fs.existsSync(f)) || "ffmpeg";
const COLOR = {drcs: "#f2a541", ppv: "#3cc6b0", bad: "#b08cff", bum: "#e8c547", es: "#ff7aa8", st: "#9AA7B1", gl: "#7fb7ff", lab: "#9AA7B1"}; // the app's own subject colours (styles.css)
const SHORT = {st: "Software Training", gl: "Guest lecture", lab: "Lab work"};
const ORDER = ["drcs", "ppv", "bad", "bum", "es"];
const KEEP_SHORTS = 16;                           // the newest ones the phone carries to college
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const h = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 10);
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const mtime = (f) => { try { return Math.round(fs.statSync(f).mtimeMs / 1000); } catch { return 0; } };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function setupWatch(app, {DATA, LECTURES, WEB, self, port, slides, marks}) {
  const HUB = process.env.LECTURE_HUB_DIR || path.join(process.env.HOME || "", ".gemini/antigravity/scratch/lecture-mac-hub");
  const UMS = path.join(DATA, "ums"), MM = path.join(UMS, "mindmap", "mindmap.json");
  const CLIPS = path.join(DATA, "watch", "sum1"), SHORTS = path.join(DATA, "watch", "shorts");
  fs.mkdirSync(SHORTS, {recursive: true});
  const api = async (p, d) => { try { const r = await fetch(self + p, {signal: AbortSignal.timeout(15000)}); return r.ok ? await r.json() : d; } catch { return d; } };

  // holidays are kept in the planner page only
  let hol = {at: 0, v: {}, end: "2027-04-10"};
  function holidays() {
    const f = path.join(WEB, "planner", "mcq.html"), at = mtime(f);
    if (at !== hol.at) {
      const t = fs.readFileSync(f, "utf8"), v = {};
      for (const m of (/var NO_CLASS = \{([\s\S]*?)\};/.exec(t)?.[1] || "").matchAll(/"(\d{4}-\d\d-\d\d)":\s*"([^"]*)"/g)) v[m[1]] = m[2];
      hol = {at, v, end: /end: "(\d{4}-\d\d-\d\d)", datesSet/.exec(t)?.[1] || "2027-04-10"};
    }
    return hol;
  }

  // ---------- the timetable, day by day ----------
  function days(lectures) {
    const tt = read(path.join(HUB, "timetable_cv6.json"), null);
    if (!tt) return {};
    const ov = read(path.join(LECTURES, "timetable_overrides.json"), {}).overrides || [];
    const not = new Set(tt.not_taken || []), {v: H, end} = holidays(), out = {};
    const at = new Map(lectures.map((l) => [String(l.sort).slice(0, 16), l]));
    for (let d = new Date(tt.effective_from + "T12:00:00"); iso(d) <= end; d.setDate(d.getDate() + 1)) {
      const day = iso(d), list = [];
      if (H[day]) continue;
      for (const s of tt.slots.filter((x) => x.day === WD[d.getDay()])) {
        const o = ov.find((x) => x.date === day && x.start === s.start);
        const sub = o ? o.subject : s.mine;
        if (!sub || (!o && not.has(sub))) continue;
        const type = (o && o.type) || s.type, key = sub.toLowerCase();
        const fac = (o && o.faculty) || "";
        const l = at.get(`${day}T${s.start}`);
        list.push([s.start, (o && o.end) || s.end, key, type, fac, (o && o.note && o.note !== "changed in the planner") ? o.note : "", l ? h(l.file) : ""]);
      }
      // a change in a period the weekly timetable leaves empty
      for (const o of ov) if (o.date === day && o.subject && !tt.slots.some((s) => s.day === WD[d.getDay()] && s.start === o.start)) {
        const l = at.get(`${day}T${o.start}`);
        list.push([o.start, o.end || o.start, o.subject.toLowerCase(), o.type || "Lecture", o.faculty || "", o.note || "", l ? h(l.file) : ""]);
      }
      list.sort((a, b) => a[0].localeCompare(b[0]));
      // two periods of one subject in a row stay two lectures: each has its own recording
      if (list.length) out[day] = list;
    }
    return out;
  }

  // ---------- pictures, slides, Shorts: name → where it comes from ----------
  const src = new Map();
  const imgName = (rel, v) => { if (!rel) return ""; const n = `img-${h(rel)}-${v || 0}.webp`; src.set(n, {img: rel, v}); return n; };
  const shortName = (rel, v) => { if (!rel) return ""; const n = `sh-${h(rel)}-${v || 0}.mp4`; src.set(n, {short: rel}); return n; };
  const slideName = (deck, p) => {
    const f = path.join(UMS, "mindmap", "slides", deck, `s${String(p).padStart(3, "0")}.webp`), v = mtime(f);
    if (!v) return "";
    const n = `sl-${h(deck)}-${p}-${v}.webp`; src.set(n, {file: f}); return n;
  };

  // ---------- scores, worked out as the planner's unit page does ----------
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const topicScore = (t) => {
    if (!t) return null;
    const vid = t.v == null ? null : t.v * 45;
    let s = null;
    if (t.m != null) { const w = 0.5 + 0.5 * Math.min(1, t.tested / Math.max(1, t.total)); s = w * t.m * 100 + (1 - w) * (vid || 0); }
    if (vid !== null && s === null) s = vid;
    if (t.stage === "taught" || t.stage === "done") s = s === null ? 10 : s + 8;
    return s === null ? null : Math.max(0, Math.min(100, s));
  };
  function scorer(KN, store, sid) {
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    return function calc(n) {
      const kids = n.c || [], kv = kids.map(calc).filter((v) => v !== null);
      const key = `${n.deck || sid}|${n.p ? `${n.p[0]}-${n.p[1]}` : ""}|${slug(n.t)}`, mark = store.marks?.[key];
      let base = kids.length ? avg(kv) : avg((n.topics || []).map((id) => topicScore(KN.get(id))).filter((x) => x !== null));
      if (mark != null) base = base === null ? mark : 0.6 * mark + 0.4 * base;
      if (!kids.length && n.p && n.deck) {
        const seen = store.seen?.[n.deck] || {};
        let k = 0;
        for (let p = n.p[0]; p <= n.p[1]; p++) if (seen[p]) k++;
        const r = k / (n.p[1] - n.p[0] + 1);
        if (r) base = base === null ? r * 25 : Math.min(100, base + r * 10);
      }
      n._v = base === null ? null : Math.round(base);
      return n._v;
    };
  }

  async function all() {
    const [L, T, K] = await Promise.all([api("/api/lectures", {lectures: []}), api("/api/tasks", {tasks: [], imps: [], tests: []}), api("/api/knowledge", {topics: []})]);
    const lectures = [...(L.lectures || []), ...(L.guests || [])];
    const mm = read(MM, {subjects: {}, decks: {}}), info = read(path.join(UMS, "subject_info.json"), {subjects: {}}).subjects || {};
    return {lectures, T, KN: new Map((K.topics || []).map((t) => [t.id, t])), mm, info, sl: slides ? slides() : {}, store: marks ? marks() : {}};
  }

  async function home(a) {
    const sum = read(path.join(CLIPS, "sum1.json"), null);
    const subjects = {};
    for (const sid of [...ORDER, ...Object.keys(SHORT)]) {
      const i = a.info[sid] || {};
      subjects[sid] = {n: i.name || SHORT[sid] || sid.toUpperCase(), c: COLOR[sid], code: i.code || "", credit: i.credit ?? null, hours: i.hours || null, marks: i.marks || null, src: i.source || "",
        units: (i.units || []).map((u) => ({no: u.no, n: u.name, h: u.hours ?? null, w: u.weight ?? null, t: Array.isArray(u.topics) ? u.topics.join(", ") : u.topics || ""}))};
    }
    const units = [];
    for (const sid of ORDER) for (const [u, x] of Object.entries(a.mm.subjects?.[sid]?.units || {}).sort((p, q) => (+p[0] || 99) - (+q[0] || 99))) {
      units.push([sid, u, x.name, scorer(a.KN, a.store, sid)(x.tree), !!(x.tree.c || []).length]);
    }
    const task = (t) => ({id: t.id, w: t.what, due: t.due || "", s: (t.subject || "").toLowerCase(), no: t.no ?? null, t: t.title || "", set: t.set || "", exam: t.exam || "", m: t.marks ?? null, done: !!t.done});
    return {days: days(a.lectures), hol: holidays().v, tests: a.T.tests || [], subjects, units, tasks: (a.T.tasks || []).map(task), imps: (a.T.imps || []).map(task),
      lec: a.lectures.slice().sort((p, q) => String(q.sort).localeCompare(String(p.sort))).map((l) => ({id: h(l.file), s: (l.subject || "").toLowerCase(), no: l.no, t: l.title || "",
        d: String(l.sort).slice(0, 10), h: l.time, i: imgName(l.img, l.img_v), i2: imgName(l.img2, l.img2_v),
        v: shortName(l.short, l.short_v), vs: Math.round(l.short_secs || 0), v2: shortName(l.short2, l.short2_v), v2s: Math.round(l.short2_secs || 0), sl: a.sl[l.file]?.pages.length || 0})),
      sum1: sum ? sum.v : "",
      // this Mac's addresses, for when the phone isn't near but the watch is on the same Wi-Fi
      mac: Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === "IPv4" && !i.internal && /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(i.address)).map((i) => `http://${i.address}:${port}`).join(",")};
  }

  function unit(a, sid, u) {
    const x = a.mm.subjects?.[sid]?.units?.[u];
    if (!x) return null;
    const tree = structuredClone(x.tree);
    scorer(a.KN, a.store, sid)(tree);
    // when a part was last taught, from the slides each lecture covered
    const taught = {};
    for (const l of a.lectures) { const s = a.sl[l.file]; if (s) for (const p of s.pages) { const k = `${s.deck}|${p}`, d = String(l.sort).slice(0, 10); if (!taught[k] || taught[k] < d) taught[k] = d; } }
    const trim = (n) => {
      const o = {t: n.t, k: n.k === "sum" ? 1 : 0, v: n._v};
      if (n.p && n.deck) {
        let day = "";
        for (let p = n.p[0]; p <= n.p[1]; p++) { const d = taught[`${n.deck}|${p}`] || ""; if (d > day) day = d; }
        if (day) o.d = day;
        if (!(n.c || []).length) { o.s = []; for (let p = n.p[0]; p <= n.p[1]; p++) { const f = slideName(n.deck, p); if (f) o.s.push([p, f]); } }
      }
      if ((n.c || []).length) { o.c = n.c.map(trim); const d = o.c.map((c) => c.d || "").sort().pop(); if (d && !o.d) o.d = d; }
      return o;
    };
    return {s: sid, u, n: x.name, tree: trim(tree)};
  }

  function lecture(a, id) {
    const l = a.lectures.find((x) => h(x.file) === id);
    if (!l) return null;
    const s = a.sl[l.file];
    return {id, t: l.title, sum: l.summary || "", topics: l.topics || [], cards: (l.cards || []).slice(0, 12).map((c) => [c.q, c.a]),
      deck: s ? s.title : "", sl: s ? s.pages.map((p) => [p, slideName(s.deck, p)]).filter((p) => p[1]) : []};
  }

  // ---------- files ----------
  let chain = Promise.resolve();
  const making = new Map();
  function small(rel) {      // a Short for the watch: one at a time, low priority, kept
    const from = path.join(LECTURES, rel);
    if (!from.startsWith(LECTURES + path.sep) || !fs.existsSync(from)) return Promise.reject(new Error("no such Short"));
    const out = path.join(SHORTS, `${h(rel)}-${mtime(from)}.mp4`);
    if (fs.existsSync(out)) return Promise.resolve(out);
    if (making.has(out)) return making.get(out);
    const p = (chain = chain.catch(() => {}).then(() => new Promise((ok, bad) => {
      const tmp = out + ".part.mp4";
      execFile("nice", ["-n", "10", FFMPEG, "-y", "-v", "error", "-i", from, "-vf", "scale=270:-2,fps=24", "-c:v", "libx264", "-profile:v", "main", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-ac", "1", "-b:a", "48k", "-movflags", "+faststart", tmp], {timeout: 180000}, (err) => {
        if (err) { fs.rmSync(tmp, {force: true}); return bad(err); }
        for (const f of fs.readdirSync(SHORTS)) if (f.startsWith(h(rel) + "-") && !f.includes(".part")) fs.rmSync(path.join(SHORTS, f), {force: true});
        fs.renameSync(tmp, out); ok(out);
      });
    }))).finally(() => making.delete(out));
    making.set(out, p);
    return p;
  }

  const CLIP = /^sum1-[a-z0-9-]+\.mp4$/;
  app.get("/watch/:name", async (req, res) => {
    const n = req.params.name, m = /^(unit|lec)-([a-z0-9]+)(?:-([a-z0-9]+))?\.json$/i.exec(n);
    try {
      if (n === "home.json" || n === "index.json" || m) {
        res.setHeader("Cache-Control", "no-store");
        const a = await all();
        if (m) { const o = m[1] === "unit" ? unit(a, m[2], m[3]) : lecture(a, m[2]); return o ? res.json(o) : res.sendStatus(404); }
        const H = await home(a);
        if (n === "home.json") return res.json(H);
        const names = ["home.json", "sum1.json", ...H.units.map((u) => `unit-${u[0]}-${u[1]}.json`), ...H.lec.map((l) => `lec-${l.id}.json`),
          ...H.lec.flatMap((l) => [l.i, l.i2]), ...H.lec.slice(0, KEEP_SHORTS).flatMap((l) => [l.v, l.v2]),
          ...(read(path.join(CLIPS, "sum1.json"), {steps: []}).steps.flatMap((s) => s.f.map((f) => f.clip))),
          ...H.lec.flatMap((l) => lecture(a, l.id).sl.map((s) => s[1]))];
        return res.json({files: [...new Set(names.filter(Boolean))]});
      }
      if (n === "sum1.json") { res.setHeader("Cache-Control", "no-cache"); return res.sendFile(path.join(CLIPS, n), (e) => e && !res.headersSent && res.sendStatus(404)); }
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      if (CLIP.test(n)) return res.sendFile(path.join(CLIPS, n), (e) => e && !res.headersSent && res.sendStatus(404));
      if (!src.has(n)) { const a = await all(); await home(a); for (const [sid, s] of Object.entries(a.mm.subjects || {})) for (const u of Object.keys(s.units || {})) unit(a, sid, u); for (const l of a.lectures) lecture(a, h(l.file)); }
      const s = src.get(n);
      if (!s) return res.sendStatus(404);
      if (s.file) return res.sendFile(s.file);
      if (s.short) return res.sendFile(await small(s.short));
      const r = await fetch(`${self}/lthumb/${s.img.split("/").map(encodeURIComponent).join("/")}?v=${s.v}&w=1600&f=webp`, {signal: AbortSignal.timeout(60000)});
      if (!r.ok) return res.sendStatus(404);
      res.type(r.headers.get("content-type") || "webp").send(Buffer.from(await r.arrayBuffer()));
    } catch (e) { console.error("watch:", n, e.message); if (!res.headersSent) res.sendStatus(500); }
  });
}
