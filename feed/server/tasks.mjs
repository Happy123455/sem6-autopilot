// Tasks and IMPs from class (owner's request, 11 Dec 2026). The Lecture Recorder hub asks NotebookLM, for each lecture,
// what the teacher set (homework, drawings, with deadlines) and what they flagged as important for exams; it lands in
// sem6_lectures.json as `tasks: {tasks, imps}`. This serves them with your own state (done, hidden) and any you add by
// hand, plus the five unit-test deadlines from the MCQ planner (kv "sem6-mcq"), so IMPs can count down to their test.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const UNITS = 5;
const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const hash = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 12);
// the feed's id for a lecture Short (the same as server/lecshorts.mjs's idOf): its seconds are in views as "lec:<id>"
const shortId = (rel) => "lshort-" + crypto.createHash("sha1").update(rel).digest("hex").slice(0, 10);
const WATCHED = 0.5; // share of a lecture's Short (or Short part 2) seen in the app that counts as watched

export function setupTasks(app, db, {LECTURES}) {
  db.exec(`CREATE TABLE IF NOT EXISTS task_state (
    id TEXT PRIMARY KEY,          -- hash of the lecture file and the text, or 'own:<time>' for one you added
    done INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0,
    own TEXT,                     -- one you added by hand: {kind, what, due, subject, exam}
    at INTEGER NOT NULL
  )`);

  function testDates() {
    let start = "2026-12-07", end = "2027-04-10";
    try {
      const d = JSON.parse(db.prepare("SELECT json FROM kv WHERE id = 'sem6-mcq'").get()?.json || "{}");
      if (d.start && d.end) ({start, end} = d);
    } catch {}
    const a = new Date(`${start}T00:00:00`).getTime(), b = new Date(`${end}T00:00:00`).getTime();
    return Array.from({length: UNITS}, (_, k) => ymd(a + ((b - a) * (k + 1)) / UNITS));
  }

  function list() {
    let lectures = [];
    try { lectures = JSON.parse(fs.readFileSync(path.join(LECTURES, "sem6_lectures.json"), "utf8")).lectures || []; } catch {}
    const state = new Map(db.prepare("SELECT * FROM task_state").all().map((r) => [r.id, r]));
    // seconds of each video seen in the app (feed and Watch tab), from the views table the tracker fills
    const seen = new Map(db.prepare("SELECT video, COUNT(*) AS n FROM views WHERE video LIKE 'lec:%' OR video LIKE 'yt:%' GROUP BY video").all().map((r) => [r.video, r.n]));
    /** how much of the lecture's Short you've watched, 0..1 (its best part), or null if it has no Short yet */
    const watchOf = (l) => {
      const parts = [[l.short, l.short_secs, l.short_yt], [l.short2, l.short2_secs, l.short2_yt]].filter((p) => p[0]);
      if (!parts.length) return null;
      return Math.min(1, Math.max(...parts.map(([rel, secs, yt]) =>
        Math.max(seen.get("lec:" + shortId(rel)) || 0, yt ? seen.get("yt:" + yt) || 0 : 0) / Math.max(1, +secs || 60))));
    };
    const tasks = [], imps = [];
    let asked = 0;
    for (const l of lectures) {
      if (!l.tasks) continue;
      asked++;
      const w = watchOf(l);
      const from = {subject: l.subject, no: l.no, title: l.title, date: String(l.sort || "").slice(0, 10), unit: l.unit ?? null,
        seen: w == null ? null : Math.round(w * 100) / 100, watched: w == null ? null : w >= WATCHED};
      for (const t of l.tasks.tasks || []) {
        const id = hash(`${l.file}|t|${t.what}`);
        const st = state.get(id);
        if (!st?.hidden) tasks.push({id, ...t, ...from, set: from.date, done: !!st?.done});
      }
      for (const t of l.tasks.imps || []) {
        const id = hash(`${l.file}|i|${t.what}`);
        const st = state.get(id);
        if (!st?.hidden) imps.push({id, ...t, ...from, set: from.date, done: !!st?.done});
      }
    }
    for (const st of state.values()) {
      if (!st.own || st.hidden) continue;
      const o = JSON.parse(st.own);
      const item = {id: st.id, what: o.what, due: o.due || "", subject: o.subject || "", exam: o.exam || "", marks: null, said: "",
        set: ymd(st.at), title: "added by you", done: !!st.done, own: true, seen: null, watched: null};
      (o.kind === "imp" ? imps : tasks).push(item);
    }
    return {tasks, imps, tests: testDates(), lectures: lectures.length, asked};
  }

  app.get("/api/tasks", (_req, res) => { res.setHeader("Cache-Control", "no-store"); res.json(list()); });
  // {id, done?, hidden?} or {add: {kind: 'task'|'imp', what, due?, subject?, exam?}}
  app.post("/api/tasks", (req, res) => {
    const b = req.body || {};
    const now = Date.now();
    if (b.add && typeof b.add.what === "string" && b.add.what.trim()) {
      const o = {kind: b.add.kind === "imp" ? "imp" : "task", what: b.add.what.trim().slice(0, 200),
        due: /^\d{4}-\d\d-\d\d$/.test(b.add.due || "") ? b.add.due : "", subject: String(b.add.subject || "").slice(0, 8), exam: String(b.add.exam || "").slice(0, 12)};
      db.prepare("INSERT INTO task_state (id, own, at) VALUES (?, ?, ?)").run(`own:${now}`, JSON.stringify(o), now);
      return res.json({ok: true});
    }
    if (typeof b.id !== "string") return res.status(400).json({ok: false});
    const cur = db.prepare("SELECT * FROM task_state WHERE id = ?").get(b.id);
    db.prepare(`INSERT INTO task_state (id, done, hidden, own, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET done = excluded.done, hidden = excluded.hidden`)
      .run(b.id, b.done == null ? cur?.done ?? 0 : b.done ? 1 : 0, b.hidden == null ? cur?.hidden ?? 0 : b.hidden ? 1 : 0, cur?.own ?? null, cur?.at ?? now);
    res.json({ok: true});
  });
}
