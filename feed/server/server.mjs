// Syllabus Shorts server: serves the phone app, streams the MP4s, and stores what was watched.
// usage: npm start (from feed/). Open the printed address on the phone (same Wi-Fi).
import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {DatabaseSync} from "node:sqlite";
import {fileURLToPath} from "node:url";
import {setupYoutube} from "./youtube.mjs";
import {setupAi} from "./ai.mjs";
import {setupNews} from "./news.mjs";
import {setupUsb} from "./usb.mjs";
import {linkQuiz} from "./quizlink.mjs";
import {setupStudy} from "./study.mjs";
import {setupOcr} from "./ocr.mjs";
import {setupInterest} from "./interest.mjs";
import {setupPrune} from "./prune.mjs";
import {setupLthumb} from "./lthumb.mjs";
import {setupReelMap} from "./reelmap.mjs";
import {setupLecShorts} from "./lecshorts.mjs";
import {makeSyllabus} from "./syllabus.mjs";
import {setupTasks} from "./tasks.mjs";
import {setupPad} from "./pad.mjs";
import {setupUms} from "./ums.mjs";
import {setupSlideMatch} from "./slidematch.mjs";
import {setupWatch} from "./watch.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const FEED = path.resolve(here, "..");
const ROOT = path.resolve(FEED, "..");
const DATA = path.join(FEED, "data");
const PORT = Number(process.env.PORT || 5180);

const db = new DatabaseSync(process.env.FEED_DB || path.join(DATA, "feed.db")); // FEED_DB: a test database
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,          -- made on the phone, so a resend is ignored
    kind TEXT NOT NULL,           -- 'watch' | 'skip'
    clip TEXT NOT NULL,
    video TEXT NOT NULL,
    from_s REAL, to_s REAL,       -- playhead at the start and end of this stretch
    secs INTEGER NOT NULL,        -- how many seconds were marked
    started_at INTEGER, ended_at INTEGER,
    received_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS views (
    video TEXT NOT NULL,
    sec INTEGER NOT NULL,         -- second of the video file
    count INTEGER NOT NULL,       -- times this second has been watched
    last_at INTEGER NOT NULL,
    PRIMARY KEY (video, sec)
  );
  CREATE TABLE IF NOT EXISTS answers (
    id TEXT PRIMARY KEY,          -- made on the phone
    qid TEXT NOT NULL,            -- question id (hash of topic + question text)
    topic TEXT NOT NULL,
    chosen TEXT,                  -- the option tapped
    correct INTEGER NOT NULL,     -- 1 or 0
    ms INTEGER,                   -- time to answer
    at INTEGER NOT NULL,
    received_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS likes (
    item TEXT PRIMARY KEY,        -- 'yt:<video id>' (a YouTube short) or 'clip:<id>' / 'video:<id>' (your own)
    value INTEGER NOT NULL,       -- how much you like it: -1 not for me, 0 none, 1 like, 2 love, 3 the best
    at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS usage (
    day TEXT NOT NULL,            -- local date, YYYY-MM-DD
    tab TEXT NOT NULL,            -- where the time went: home, shorts, watch, review, news, planner, you
    secs INTEGER NOT NULL,
    PRIMARY KEY (day, tab)
  );
  CREATE TABLE IF NOT EXISTS usage_ids (id TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS qcheck (
    qid TEXT PRIMARY KEY,
    status TEXT NOT NULL,         -- 'ok' (use it) | 'no' (drop it)
    at INTEGER NOT NULL
  );
`);
const insEvent = db.prepare(
  `INSERT OR IGNORE INTO events (id, kind, clip, video, from_s, to_s, secs, started_at, ended_at, received_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);
const upView = db.prepare(
  `INSERT INTO views (video, sec, count, last_at) VALUES (?, ?, 1, ?)
   ON CONFLICT (video, sec) DO UPDATE SET count = count + 1, last_at = excluded.last_at`
);

// sure: 1 you were sure, 0 a guess, NULL not asked (answers from before this was added)
try { db.exec("ALTER TABLE answers ADD COLUMN sure INTEGER"); } catch {}
const insAnswer = db.prepare(
  `INSERT OR IGNORE INTO answers (id, qid, topic, chosen, correct, ms, at, received_at, sure) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
);

// quiz bank: data/quiz/*.json. The first option is the right one; the app shuffles them.
// A question's id is a hash of its topic and text, so editing the text makes it a new question to check.
let linesCache = {mt: 0, lines: []};
function loadQuiz() {
  const dir = path.join(DATA, "quiz");
  const status = Object.fromEntries(db.prepare("SELECT qid, status FROM qcheck").all().map((r) => [r.qid, r.status]));
  const out = [];
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    for (const q of JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).questions) {
      const id = crypto.createHash("sha1").update(`${q.topic}|${q.q}`).digest("hex").slice(0, 10);
      out.push({id, topic: q.topic, q: q.q, options: q.options, why: q.why || "", check: !!q.check, status: status[id] || null, src: q.src});
    }
  }
  // where each question comes from: the sentence (clip and second) of your videos that teaches its answer
  try {
    const lf = path.join(DATA, "lines.json");
    const mt = fs.statSync(lf).mtimeMs;
    if (linesCache.mt !== mt) linesCache = {mt, lines: JSON.parse(fs.readFileSync(lf, "utf8"))};
    linkQuiz(out, linesCache.lines);
  } catch { /* no lines.json yet: run npm run clips */ }
  return out.map(({src, source, ...q}) => ({...q, src: source ? {clip: source.clip, at: source.at, text: source.text} : null}));
}

const app = express();
// the phone app runs from its own origin (http://localhost inside the app), so the Mac allows it to call in
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type, range");
  res.setHeader("Access-Control-Expose-Headers", "content-length, content-range, accept-ranges");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({limit: "2mb"}));
// the phone app looks for the Mac on the Wi-Fi with this
app.get("/api/ping", (_req, res) => res.json({app: "syllabus-shorts", host: os.hostname(), at: Date.now(),
  ips: Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === "IPv4" && !i.internal).map((i) => i.address)}));

let ai = null; // the AI check runs on new finds as soon as a search adds them
const syl = makeSyllabus(DATA); // DRCS + PPV from the PDFs, BAD + BUM + ES grown from your lectures
const approvedShorts = setupYoutube(app, db, {FEED, DATA, syl, onFound: () => ai?.drain(), getAi: () => ai});
ai = setupAi(app, db, {FEED, DATA, syl});
setupNews(app, db, {DATA, ai, syl});
const LECTURES = process.env.LECTURE_DIR || path.join(os.homedir(), "College_Lectures");
const study = setupStudy(app, db, {DATA, LECTURES, ai, yt: approvedShorts, syl, quiz: loadQuiz});
setupOcr(app, {FEED, DATA, LECTURES}); // the text inside each infographic, for the planner's search
setupInterest(app, db, {syl, study}); // the weekly interest check: what you watch and skip, lane by lane
setupPrune(app, db); // shorts you keep skipping, or with few views, leave the feed

// clip list, re-read each time so a rebuild shows up without a restart, plus the YouTube shorts you approved
app.get("/api/clips", (_req, res) => {
  const d0 = syl.syllabus();
  const d = lecShorts.addTo({...d0, videos: {...d0.videos}, clips: [...d0.clips]});   // + your lectures' NotebookLM shorts
  const yt = approvedShorts(d.topics);
  // when each of your videos was made (the MP4's date), for "upload date" filters and sorting
  for (const v of Object.values(d.videos)) {
    if (v.kind === "lecture") continue;
    try { v.published = fs.statSync(path.join(ROOT, "videos", v.file)).mtimeMs; } catch { v.published = null; }
  }
  // focus: per topic, how much the feed leans towards it and why (credits, hard topics, lectures, your box)
  const focus = study.focus();
  // plan: each topic's stage (next / now / unit / taught / recall / done / later) from the planner and your lectures
  const plan = study.plan();
  const fsig = crypto.createHash("sha1").update(JSON.stringify([focus, plan.stages, d.topics.length])).digest("hex").slice(0, 8);
  res.json({...d, yt: yt.clips, focus, plan, built: `${d.built}|yt${yt.version}|f${fsig}|ls${d.clips.length - d0.clips.length}`});
});

// everything the app needs to know about past watching
app.get("/api/state", (_req, res) => {
  const views = {};
  for (const r of db.prepare("SELECT video, sec, count, last_at FROM views").all()) {
    (views[r.video] ||= []).push([r.sec, r.count, r.last_at]);
  }
  const skips = db.prepare("SELECT clip, COUNT(*) AS n, MAX(ended_at) AS last FROM events WHERE kind = 'skip' GROUP BY clip").all();
  const answers = db.prepare("SELECT qid, topic, correct, at, sure FROM answers ORDER BY at").all().map((r) => [r.qid, r.topic, r.correct, r.at, r.sure]);
  res.json({views, skips, answers});
});

app.get("/api/quiz", (_req, res) => {
  try {
    res.json({questions: loadQuiz()});
  } catch (err) {
    console.error(err);
    res.status(500).json({questions: [], error: String(err)});
  }
});

// keep or drop a draft question; status null undoes it
app.post("/api/qcheck", (req, res) => {
  const {qid, status, at} = req.body || {};
  if (typeof qid !== "string") return res.status(400).json({ok: false});
  // a change made offline earlier never overwrites a newer one
  const cur = db.prepare("SELECT at FROM qcheck WHERE qid = ?").get(qid);
  if (at && cur && cur.at > at) return res.json({ok: true, stale: true});
  if (status === "ok" || status === "no") db.prepare("INSERT OR REPLACE INTO qcheck (qid, status, at) VALUES (?, ?, ?)").run(qid, status, Date.now());
  else db.prepare("DELETE FROM qcheck WHERE qid = ?").run(qid);
  res.json({ok: true});
});

// events from the phone's outbox
app.post("/api/events", (req, res) => {
  const evs = Array.isArray(req.body?.events) ? req.body.events : [];
  const now = Date.now();
  let added = 0;
  db.exec("BEGIN");
  try {
    for (const e of evs) {
      if (e?.kind === "usage") { // time spent in the app, a minute or so at a time
        if (typeof e.id !== "string" || !/^\d{4}-\d\d-\d\d$/.test(e.day || "") || typeof e.tab !== "string") continue;
        if (!db.prepare("INSERT OR IGNORE INTO usage_ids (id) VALUES (?)").run(e.id).changes) continue;
        const secs = Math.max(0, Math.min(3600, Math.round(Number(e.secs) || 0)));
        db.prepare("INSERT INTO usage (day, tab, secs) VALUES (?, ?, ?) ON CONFLICT (day, tab) DO UPDATE SET secs = secs + excluded.secs")
          .run(e.day, e.tab.slice(0, 20), secs);
        added++;
        continue;
      }
      if (e?.kind === "answer") {
        if (typeof e.id !== "string" || typeof e.qid !== "string" || typeof e.topic !== "string") continue;
        const r = insAnswer.run(e.id, e.qid, e.topic, String(e.chosen ?? ""), e.correct ? 1 : 0, Number(e.ms) || null, Number(e.at) || now, now, e.sure === true ? 1 : e.sure === false ? 0 : null);
        added += Number(r.changes);
        continue;
      }
      if (typeof e?.id !== "string" || typeof e.video !== "string" || typeof e.clip !== "string") continue;
      const secs = Array.isArray(e.secs) ? [...new Set(e.secs.filter((s) => Number.isInteger(s) && s >= 0 && s < 36000))] : [];
      const r = insEvent.run(e.id, e.kind === "skip" ? "skip" : "watch", e.clip, e.video, e.from ?? null, e.to ?? null,
        secs.length, e.startedAt ?? null, e.endedAt ?? null, now);
      if (r.changes === 0) continue; // already had it
      added++;
      for (const s of secs) upView.run(e.video, s, e.endedAt ?? now);
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    console.error(err);
    return res.status(500).json({ok: false});
  }
  res.json({ok: true, added});
});

// how much you like things (one value per item; the newest change wins, so the phone and the laptop agree)
app.get("/api/likes", (_req, res) => {
  res.json({likes: Object.fromEntries(db.prepare("SELECT item, value, at FROM likes").all().map((r) => [r.item, [r.value, r.at]]))});
});
app.post("/api/likes", (req, res) => {
  const {item, value, at} = req.body || {};
  if (typeof item !== "string" || !/^(yt|clip|video):[\w.:-]{1,80}$/.test(item) || ![-1, 0, 1, 2, 3].includes(value)) return res.status(400).json({ok: false});
  const when = Number(at) || Date.now();
  const cur = db.prepare("SELECT at FROM likes WHERE item = ?").get(item);
  if (cur && cur.at > when) return res.json({ok: true, stale: true});
  db.prepare("INSERT INTO likes (item, value, at) VALUES (?, ?, ?) ON CONFLICT (item) DO UPDATE SET value = excluded.value, at = excluded.at").run(item, value, when);
  res.json({ok: true});
});

// playlists (Watch later and your own) and what you took out of your watch history; newest change wins,
// so the phone and the laptop agree. Items are catalogue keys: c:<clip id>, y:<YouTube id>, v:<video id>.
db.exec(`CREATE TABLE IF NOT EXISTS playlists (id TEXT PRIMARY KEY, name TEXT NOT NULL, items TEXT NOT NULL, at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS history_hide (item TEXT PRIMARY KEY, at INTEGER NOT NULL)`);
const itemKey = (s) => typeof s === "string" && (s === "*" || /^[cyv]:[\w.:-]{1,80}$/.test(s));
app.get("/api/lists", (_req, res) => {
  res.json({
    lists: db.prepare("SELECT id, name, items, at, deleted FROM playlists").all().map((r) => ({...r, items: JSON.parse(r.items), deleted: !!r.deleted})),
    hidden: Object.fromEntries(db.prepare("SELECT item, at FROM history_hide").all().map((r) => [r.item, r.at])),
  });
});
app.post("/api/lists", (req, res) => {
  const {id, name, items, at, deleted} = req.body || {};
  if (typeof id !== "string" || !/^[\w-]{1,40}$/.test(id) || typeof name !== "string" || name.length > 150
    || !Array.isArray(items) || items.length > 5000 || !items.every(itemKey)) return res.status(400).json({ok: false});
  const when = Number(at) || Date.now();
  const cur = db.prepare("SELECT at FROM playlists WHERE id = ?").get(id);
  if (cur && cur.at > when) return res.json({ok: true, stale: true});
  db.prepare(`INSERT INTO playlists (id, name, items, at, deleted) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET name = excluded.name, items = excluded.items, at = excluded.at, deleted = excluded.deleted`)
    .run(id, name, JSON.stringify(items), when, deleted ? 1 : 0);
  res.json({ok: true});
});
app.post("/api/history/hide", (req, res) => {
  const {item, at} = req.body || {};
  if (!itemKey(item)) return res.status(400).json({ok: false});
  const when = Number(at) || Date.now();
  db.prepare("INSERT INTO history_hide (item, at) VALUES (?, ?) ON CONFLICT (item) DO UPDATE SET at = MAX(at, excluded.at)").run(item, when);
  res.json({ok: true});
});

// digital wellbeing: time in the app by day and tab, and watching by day (your videos and YouTube apart)
app.get("/api/usage", (_req, res) => {
  const since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  const usage = db.prepare("SELECT day, tab, secs FROM usage WHERE day >= ? ORDER BY day").all(since);
  const watch = db.prepare(`SELECT date(COALESCE(ended_at, received_at) / 1000, 'unixepoch', 'localtime') AS day,
      SUM(CASE WHEN video LIKE 'yt:%' THEN secs ELSE 0 END) AS yt, SUM(CASE WHEN video LIKE 'yt:%' THEN 0 ELSE secs END) AS own
    FROM events WHERE kind = 'watch' GROUP BY day HAVING day >= ? ORDER BY day`).all(since);
  res.json({usage, watch});
});

// export everything as one JSON file (backup)
app.get("/api/export", (_req, res) => {
  res.attachment(`syllabus-shorts-${new Date().toISOString().slice(0, 10)}.json`);
  res.json({
    exported: new Date().toISOString(),
    events: db.prepare("SELECT * FROM events ORDER BY received_at").all(),
    views: db.prepare("SELECT * FROM views").all(),
    answers: db.prepare("SELECT * FROM answers ORDER BY at").all(),
    qcheck: db.prepare("SELECT * FROM qcheck").all(),
    likes: db.prepare("SELECT * FROM likes").all(),
    playlists: db.prepare("SELECT * FROM playlists").all(),
    history_hide: db.prepare("SELECT * FROM history_hide").all(),
    usage: db.prepare("SELECT * FROM usage").all(),
    youtube: db.prepare("SELECT vid, topic, status, decided_at FROM yt").all(), // links and your decisions only
  });
});

// small saved documents for the hosted pages (the MCQ planner's marks), so the phone and the Mac share them
db.exec("CREATE TABLE IF NOT EXISTS kv (id TEXT PRIMARY KEY, json TEXT NOT NULL, at INTEGER NOT NULL)");
const kvId = (s) => /^[\w.-]{1,80}$/.test(s) ? s : null;
app.get("/api/kv/:id", (req, res) => {
  const id = kvId(req.params.id);
  if (!id) return res.status(400).json({ok: false});
  const r = db.prepare("SELECT json, at FROM kv WHERE id = ?").get(id);
  res.json(r ? {exists: true, data: JSON.parse(r.json), at: r.at} : {exists: false});
});
app.put("/api/kv/:id", (req, res) => {
  const id = kvId(req.params.id);
  if (!id || req.body == null || typeof req.body !== "object") return res.status(400).json({ok: false});
  const at = Number(req.query.at) || Date.now(); // when the change was made (on a phone that was offline, maybe a while ago)
  const cur = db.prepare("SELECT at FROM kv WHERE id = ?").get(id);
  if (cur && cur.at > at) return res.json({ok: true, stale: true, at: cur.at});
  db.prepare("INSERT INTO kv (id, json, at) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET json = excluded.json, at = excluded.at").run(id, JSON.stringify(req.body), at);
  res.json({ok: true, at});
});

// recorded lectures from the Lecture Recorder hub (~/College_Lectures): titles, NotebookLM summaries and
// infographics, shown on the MCQ planner's mind map. Only the feed, infographics and audio are served.
setupTasks(app, db, {LECTURES});
app.get("/api/lectures", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try { res.type("json").send(fs.readFileSync(path.join(LECTURES, "sem6_lectures.json"), "utf8")); }
  catch { res.json({updated: null, lectures: []}); }
});
// one-day timetable changes (a teacher away, another subject in that period): the planner's day card edits them,
// the Lecture Recorder hub reads the same file when it files a recording (lecture_ai.day_slots)
const OVERRIDES = path.join(LECTURES, "timetable_overrides.json");
const readOv = () => { try { return JSON.parse(fs.readFileSync(OVERRIDES, "utf8")).overrides || []; } catch { return []; } };
app.get("/api/timetable/overrides", (_req, res) => { res.setHeader("Cache-Control", "no-store"); res.json({overrides: readOv()}); });
// body {date, start, subject?, faculty?, end?, type?, note?, who?, at?, remove?}: sets (or with remove, clears) that period's
// change. `at` = when it was made: the phone sends changes made away from the Mac later, and the newest one wins
app.post("/api/timetable/overrides", (req, res) => {
  const b = req.body || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || "") || !/^\d{2}:\d{2}$/.test(b.start || "")) return res.status(400).json({error: "date and start needed"});
  const all = readOv(), same = o => o.date === b.date && o.start === b.start, at = Number(b.at) || Date.now();
  if (all.some(o => same(o) && o.at > at)) return res.json({overrides: all});
  const list = all.filter(o => !same(o));
  if (!b.remove) {
    const o = {date: b.date, start: b.start, subject: String(b.subject || "").toUpperCase().slice(0, 8), at};
    for (const k of ["faculty", "end", "type", "note", "who"]) if (b[k]) o[k] = String(b[k]).slice(0, 200);
    list.push(o);
  }
  list.sort((a, c) => (a.date + a.start).localeCompare(c.date + c.start));
  fs.writeFileSync(OVERRIDES + ".tmp", JSON.stringify({overrides: list}, null, 2));
  fs.renameSync(OVERRIDES + ".tmp", OVERRIDES);
  res.json({overrides: list});
});
// infographics are made by the Lecture Recorder hub (it drives NotebookLM in Chrome); these two routes pass
// the planner's "Make infographic" button through to it, so the phone never needs the hub's address
const HUB = process.env.LECTURE_HUB || "http://127.0.0.1:5055";
async function hub(res, url) {
  try {
    const r = await fetch(HUB + url, {signal: AbortSignal.timeout(8000)});
    res.status(r.status).type("json").send(await r.text());
  } catch { res.status(502).json({error: "Lecture Recorder hub is not running (localhost:5055)"}); }
}
// the day's automation as one time bar (app Home and planner): every lecture, its Short and its YouTube upload
app.get("/api/pipeline", (req, res) => hub(res, "/api/pipeline"));
app.post("/api/lectures/infographic", (req, res) => {
  const file = String(req.body?.file || "");
  if (!/\.m4a$/i.test(file)) return res.status(400).json({error: "file must be a lecture .m4a"});
  hub(res, "/api/make-infographic?file=" + encodeURIComponent(file) + (req.body?.queue ? "&queue=1" : ""));
});
app.get("/api/lectures/jobs", (_req, res) => { res.setHeader("Cache-Control", "no-store"); hub(res, "/api/infographic-jobs"); });
app.use("/lectures", (req, res, next) => /(_Infographic(_2)?\.png|_Short2?\.(mp4|jpg)|\.m4a)$/i.test(decodeURIComponent(req.path)) ? next() : res.sendStatus(404),
  express.static(LECTURES, {acceptRanges: true, maxAge: "1h", dotfiles: "deny"}));
setupLthumb(app, {DATA, LECTURES});
setupUms(app, {DATA, FEED}); // faculty e-notes from UMS (downloaded about twice a day), listed under each unit on the syllabus map
const lectureSlides = setupSlideMatch(app, {DATA, LECTURES}); // the faculty's slides each lecture covered, under its infographic
setupReelMap(app, db, {LECTURES});
setupWatch(app, {DATA, LECTURES, WEB: path.join(FEED, "web", "public"), self: `http://127.0.0.1:${PORT}`, port: PORT, slides: lectureSlides,
  marks: () => { try { return JSON.parse(db.prepare("SELECT json FROM kv WHERE id = 'sem6-enote-marks'").get()?.json || "{}"); } catch { return {}; } }}); // the Galaxy Watch app's data
const lecShorts = setupLecShorts(app, db, {LECTURES}); // NotebookLM shorts of your lectures, in the feed (before /media below)   // infographics + their syllabus topics, for the reel's unit panel   // light JPEG copies of the infographics for cards and the viewer
// the hub asks which unit a lecture covered, to put its Short in that unit's YouTube playlist
// the hub names a Short's YouTube playlist after its unit. These three playlists were made before the units had names:
// it must not see a name now, or the next Short would start a second playlist for the same unit
const UNNAMED_PLAYLISTS = new Set(["bad1", "bum1", "es1"]);
app.get("/api/lecture-unit", (req, res) => {
  const u = lecShorts.unitOf(String(req.query.file || ""), syl.syllabus()) || {};
  if (UNNAMED_PLAYLISTS.has(`${u.subject}${u.unit}`)) u.unitName = "From your lectures";
  res.json(u);
});
app.use("/media", express.static(path.join(ROOT, "videos"), {acceptRanges: true, maxAge: "1h"}));
app.use("/thumbs", express.static(path.join(DATA, "thumbs"), {maxAge: "1d"}));
const dist = path.join(FEED, "dist");
app.use(express.static(dist));
// the phone on the USB cable: linked automatically when plugged in
const usb = setupUsb(PORT);
app.get("/api/usb", (_req, res) => res.json(usb.state()));

app.get("*", (_req, res) => {
  if (fs.existsSync(path.join(dist, "index.html"))) res.sendFile(path.join(dist, "index.html"));
  else res.status(404).send("App not built yet: run npm run build in feed/");
});

const httpServer = app.listen(PORT, "0.0.0.0", () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === "IPv4" && !i.internal).map((i) => i.address);
  console.log(`Syllabus Shorts is running.`);
  console.log(`  on this Mac:   http://localhost:${PORT}`);
  for (const ip of ips) console.log(`  on your phone: http://${ip}:${PORT}`);
});
setupPad(httpServer);
