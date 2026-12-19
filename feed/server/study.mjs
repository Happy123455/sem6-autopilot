// Study helpers fed by your recorded lectures (the Lecture Recorder hub's ~/College_Lectures/sem6_lectures.json):
//
// - Flashcards: for each lecture with a NotebookLM summary, Gemini writes only the few most important cards
//   (at most 5), the key words, the syllabus topics it touched, and 1–2 YouTube searches for shorts on them.
//   The searches run through the YouTube queue (server/youtube.mjs searchLecture: most-viewed first), and what
//   they find goes through the usual AI check, so the day's lecture topics turn up in the feed as the day goes on.
// - "Topics I don't know": a box you type into. Each entry is filed under a syllabus topic, searched for shorts,
//   and lifts that topic in the feed until you mark it learned.
// - Focus: one number per topic that the feed leans towards (data/focus.json): subject credits, hard topics,
//   wrong quiz answers, flashcards marked "again", the box above, and recent lectures.
//
// Only the lecture's title, summary and NotebookLM topics are sent to Google's API (never the audio or transcript).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {ELECTIVES} from "./syllabus.mjs";

const MAX_CARDS = 5;
const PROMPT_V = 5; // bump when the card prompt changes: every lecture's cards are made again
const DAY = 864e5;
const hash = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 12);

export function setupStudy(app, db, {DATA, LECTURES, ai, yt, syl, quiz}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS lec_cards (
      lecture TEXT PRIMARY KEY,     -- the lecture's audio file (relative to ~/College_Lectures)
      sig TEXT NOT NULL,            -- hash of what the cards were made from: a new summary makes new cards
      subject TEXT, title TEXT, at INTEGER NOT NULL, lec_at INTEGER,
      data TEXT,                    -- {relevant, cards: [{q, a, topic}], keywords, topics, searches: [{q, topic, k}]}
      error TEXT
    );
    CREATE TABLE IF NOT EXISTS card_marks (id TEXT PRIMARY KEY, topic TEXT, mark TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS weak (
      id TEXT PRIMARY KEY, text TEXT NOT NULL, topic TEXT, q TEXT, at INTEGER NOT NULL,
      done_at INTEGER, removed INTEGER NOT NULL DEFAULT 0
    );
  `);
  const syllabus = () => syl.syllabus();
  const queries = () => syl.queries();
  const focusCfg = () => { try { return JSON.parse(fs.readFileSync(path.join(DATA, "focus.json"), "utf8")); } catch { return {credits: {}, hard: [], weights: {}}; } };
  const lectures = () => {
    try { return JSON.parse(fs.readFileSync(path.join(LECTURES, "sem6_lectures.json"), "utf8")).lectures || []; } catch { return []; }
  };
  const subjOf = (l) => String(l.subject || l.scheduled || "").toLowerCase();
  const listOf = (v) => { // the hub stores lists as Python-style strings: "['a', 'b']"
    if (Array.isArray(v)) return v;
    try { return JSON.parse(String(v || "[]").replace(/'/g, '"')); } catch { return []; }
  };
  // your exam subjects only (the ones with credits in focus.json): not Software Training or other recordings
  const usable = (l) => String(l.quiet) !== "True" && (l.summary || "").length > 80 && l.file && subjOf(l) in (focusCfg().credits || {});
  const lecAt = (l) => Date.parse(l.sort || "") || null;

  // ---------- lecture → flashcards, key words, searches ----------
  const cardSchema = {
    type: "OBJECT",
    properties: {
      relevant: {type: "BOOLEAN"},
      cards: {type: "ARRAY", items: {type: "OBJECT", properties: {n: {type: "INTEGER"}, q: {type: "STRING"}, a: {type: "STRING"}, topic: {type: "STRING"}}, required: ["q", "a", "topic"]}},
      keywords: {type: "ARRAY", items: {type: "STRING"}},
      topics: {type: "ARRAY", items: {type: "STRING"}},
      searches: {type: "ARRAY", items: {type: "OBJECT", properties: {q: {type: "STRING"}, topic: {type: "STRING"}, k: {type: "ARRAY", items: {type: "STRING"}}}, required: ["q", "topic", "k"]}},
      nodes: {type: "ARRAY", items: {type: "OBJECT", properties: {n: {type: "STRING"}, topic: {type: "STRING"}, cards: {type: "ARRAY", items: {type: "INTEGER"}}, hard: {type: "BOOLEAN"}}, required: ["n", "topic", "cards", "hard"]}},
      new_topics: {type: "ARRAY", items: {type: "OBJECT", properties: {name: {type: "STRING"}, unit: {type: "INTEGER"}, q: {type: "STRING"}, k: {type: "ARRAY", items: {type: "STRING"}}}, required: ["name", "q", "k"]}},
    },
    required: ["relevant", "cards", "keywords", "topics", "searches"],
  };
  async function makeCards(l) {
    const data = syllabus();
    const subj = subjOf(l);
    const elective = ELECTIVES.some((e) => e.id === subj); // no syllabus PDF: its topics grow from lectures
    const x = syl.extra(), official = elective ? [1, 2, 3, 4, 5].filter((u) => x.units?.[`${subj}${u}`]) : []; // its official units, once known (BUM, ES)
    // flashcards NotebookLM made from the recording (the lecture hub asks its chat); this AI only picks and files them
    const nlm = Array.isArray(l.cards) ? l.cards.filter((c) => c && c.q && c.a) : [];
    const maxCards = nlm.length && Number(l.minutes) >= 80 ? 8 : MAX_CARDS; // a 100-min tutorial keeps more
    // NotebookLM's mind map of the lecture: every node gets a topic, the cards that test it and how hard it is
    const mm = l.mindmap && l.mindmap.t ? l.mindmap : null;
    const mmLines = [];
    (function walk(nd, id, d) { if (id) mmLines.push(`${id} ${"  ".repeat(d)}${nd.t}`); (nd.c || []).forEach((c, i) => walk(c, id ? `${id}.${i + 1}` : `${i + 1}`, d + 1)); })(mm || {}, "", -1);
    const inFeed = elective || data.topics.some((t) => t.subject === subj);
    const topics = data.topics.filter((t) => t.subject === subj).map((t) => `${t.id}: unit ${t.unit}, ${t.name}`).join("\n");
    const prompt = `A B.Tech Civil Engineering student (semester 6) recorded a ${l.subject} lecture. NotebookLM summarised it:
Title: ${l.title}
Topics: ${listOf(l.topics).join("; ")}
Summary: ${l.summary}

Make study material for MCQ revision:
- relevant: false if this isn't real course content (noise, small talk, the student talking about apps); then leave everything else empty.
${nlm.length ? `- cards: NotebookLM already made these flashcards from the recording (number. question → answer):
${nlm.map((c, i) => `${i + 1}. ${c.q} → ${c.a}`).join("\n")}
Keep the most important ones, at most ${maxCards}, as they are: n = its number, q and a copied unchanged. Drop any about the course itself (units, exam pattern, marks, attendance).` :
`- cards: only the MOST important subject knowledge from this lecture, at most ${maxCards} (fewer is better). Never make cards about the course itself (number of units or modules, exam pattern, marks, attendance, what the semester will focus on). q is a short question, a is the answer in one or two short sentences, with the key number or term if there is one. Stick to what the summary says plus standard textbook facts; no guessing.`}
- keywords: 3 to 6 key words or short concepts (2–4 words each) worth looking up.
${mm ? `- nodes: NotebookLM's mind map of this lecture is below (id, then label). For EVERY node give n = its id, topic = the syllabus topic id it belongs to (or "none"), cards = the 1-based numbers of the cards in YOUR cards list that test it (may be empty), hard = true if a student usually finds it hard (formulas, design steps, code clauses, tricky reasoning), false for plain definitions or facts.
${mmLines.join("\n")}
` : ""}${inFeed ? `- topics: the ids of the syllabus topics below that this lecture covered.
- card topic: the id of the topic each card belongs to, or "none".
- searches: 1 or 2 YouTube searches (under 7 words, syllabus words only) that would find good short explainers of the hardest idea in this lecture. topic = the id it belongs to; k = 2 to 4 words that a matching video's title would contain.

${elective ? `- new_topics: this subject's topics are collected from lectures. List the 1 to 3 main, specific syllabus-style topics (e.g. "HVAC systems", "Fire protection systems", not "Overview of the subject") this lecture taught (2–6 words each, like a line in a syllabus, e.g. "Water supply systems in buildings") that are NOT already in the list below. q = a YouTube search under 7 words for a short explainer of it; k = 2 to 4 words a matching video's title would contain.${official.length ? " unit = the number of the official unit below whose contents cover the topic." : ""} Cards, topics and searches may name a new topic by its exact name instead of an id.
${official.length ? `
Official units:
${official.map((u) => `${u} ${x.units[`${subj}${u}`]}: ${x.contents?.[`${subj}${u}`] || ""}`).join("\n")}
` : ""}` : ""}
Syllabus topics (id: unit, name)${elective ? " collected so far (may be empty)" : ""}:
${topics || "(none yet)"}` : `- topics, searches: empty. card topic: "none".`}`;
    const j = await ai.generate({contents: [{parts: [{text: prompt}]}],
      generationConfig: {responseMimeType: "application/json", responseSchema: cardSchema, temperature: 0.3}}, {lite: true});
    const a = JSON.parse((j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("") || "{}");
    const s = (x, n) => String(x || "").trim().slice(0, n);
    // electives: file the lecture's new topics under their official unit, or (BAD, whose units aren't known) the unit
    // whose MCQ segment the lecture falls in, so they get searched and checked like any syllabus topic
    const byName = new Map();
    if (elective && a.relevant) {
      const byDate = unitOfDate(lecAt(l) || Date.now()), unitFor = (t) => official.includes(Number(t.unit)) ? Number(t.unit) : byDate;
      const had = new Map(x.topics.filter((t) => t.subject === subj).map((t) => [t.name.toLowerCase(), t.id])); // the same topic again keeps its id
      const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
      const fresh = (a.new_topics || []).slice(0, 3).filter((t) => s(t.name, 60).length > 3).map((t) => ({
        id: had.get(s(t.name, 60).toLowerCase()) || `${subj}${unitFor(t)}.${slug(t.name)}`, name: s(t.name, 60), subject: subj, unit: unitFor(t), q: s(t.q, 80) || s(t.name, 60),
        k: (t.k || []).map((k) => s(k, 30).toLowerCase()).filter(Boolean).slice(0, 4), from: l.title, at: Date.now()}));
      for (const t of syl.addTopics(fresh)) { yt.queueTopic(t.id); console.log(`New ${subj.toUpperCase()} topic from ${l.title}: ${t.name} (unit ${t.unit})`); }
      for (const t of fresh) byName.set(t.name.toLowerCase(), t.id);
    }
    const valid = new Set(syllabus().topics.filter((t) => t.subject === subj).map((t) => t.id));
    const idOf = (x) => valid.has(x) ? x : byName.get(String(x || "").toLowerCase()) || null;
    a.topics = [...(a.topics || []), ...byName.values()];
    for (const c of a.cards || []) c.topic = idOf(c.topic);
    for (const x of a.searches || []) x.topic = idOf(x.topic);
    return {
      relevant: !!a.relevant,
      cards: (a.cards || []).slice(0, maxCards).map((c) => {
        const o = nlm.length && nlm[Number(c.n) - 1]; // NotebookLM's own wording
        return {q: s(o ? o.q : c.q, 220), a: s(o ? o.a : c.a, 400), topic: valid.has(c.topic) ? c.topic : null, by: nlm.length ? "notebooklm" : "ai"};
      }).filter((c) => c.q && c.a),
      keywords: [...new Set((a.keywords || []).map((k) => s(k, 40)).filter(Boolean))].slice(0, 6),
      topics: [...new Set((a.topics || []).map(idOf).filter(Boolean))],
      nodes: mm ? (a.nodes || []).filter((x) => /^\d+(\.\d+)*$/.test(String(x.n))).map((x) => ({n: String(x.n), topic: idOf(x.topic), cards: (x.cards || []).map(Number).filter((k) => k >= 1 && k <= maxCards), hard: !!x.hard})) : [],
      searches: (a.searches || []).filter((x) => x.q && valid.has(x.topic)).slice(0, 2)
        .map((x) => ({q: s(x.q, 80), topic: x.topic, k: (x.k || []).map((k) => s(k, 30).toLowerCase()).filter(Boolean).slice(0, 4)})),
    };
  }

  let running = false, lastError = "";
  async function processLectures() {
    if (running || !ai?.hasKey()) return;
    running = true;
    try {
      const have = new Map(db.prepare("SELECT lecture, sig, error, at FROM lec_cards").all().map((r) => [r.lecture, r]));
      // newest first: today's lecture is the one you want cards for
      for (const l of lectures().filter(usable).sort((a, b) => (lecAt(b) || 0) - (lecAt(a) || 0))) {
        const sig = hash(`${PROMPT_V}|${l.title}|${l.summary}|${l.topics}|${JSON.stringify(l.cards || [])}|${JSON.stringify(l.mindmap || null)}`); // NotebookLM's cards arriving remakes them
        const cur = have.get(l.file);
        if (cur && cur.sig === sig && (!cur.error || Date.now() - cur.at < 3 * 3600e3)) continue; // done, or failed recently
        try {
          const d = await makeCards(l);
          db.prepare(`INSERT INTO lec_cards (lecture, sig, subject, title, at, lec_at, data, error) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)
            ON CONFLICT (lecture) DO UPDATE SET sig = excluded.sig, subject = excluded.subject, title = excluded.title, at = excluded.at,
            lec_at = excluded.lec_at, data = excluded.data, error = NULL`).run(l.file, sig, subjOf(l), l.title, Date.now(), lecAt(l), JSON.stringify(d));
          if (d.relevant) for (const x of d.searches) {
            yt.queueSearch({key: `L:${x.topic}:${x.q.toLowerCase()}`, label: x.q, q: x.q, topic: x.topic, k: [...x.k, ...d.keywords.map((k) => k.toLowerCase())],
              why: `from your lecture: ${l.title}`.slice(0, 80)});
          }
          lastError = "";
          console.log(`Flashcards for ${l.title}: ${d.relevant ? `${d.cards.length} cards, ${d.searches.length} searches` : "not course content"}`);
        } catch (err) {
          lastError = err.message;
          db.prepare(`INSERT INTO lec_cards (lecture, sig, subject, title, at, lec_at, error) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (lecture) DO UPDATE SET at = excluded.at, error = excluded.error`).run(l.file, sig, subjOf(l), l.title, Date.now(), lecAt(l), err.message.slice(0, 300));
          console.error(`Flashcards for ${l.title}: ${err.message}`);
          if (err.retry || err.status === 429) break; // out of AI quota: try later
        }
      }
    } finally {
      running = false;
    }
  }
  setTimeout(() => processLectures(), 20000);
  setInterval(() => processLectures(), 10 * 60e3); // the hub adds lectures through the day

  // ---------- where you are: the MCQ planner's unit segments and marks, plus what the lectures covered ----------
  const plannerDoc = () => { try { return JSON.parse(db.prepare("SELECT json FROM kv WHERE id = 'sem6-mcq'").get()?.json || "null"); } catch { return null; } };
  function deadlines() { // the planner splits the semester into five equal segments; each ends with that unit's MCQ test
    const d = plannerDoc(), p = (x) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(x || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : null; };
    const a = p(d?.start) ?? p("2026-12-07"), b = p(d?.end) ?? p("2027-04-10");
    return [1, 2, 3, 4, 5].map((k) => a + (b - a) * k / 5);
  }
  function unitOfDate(t) { const dl = deadlines(); const k = dl.findIndex((x) => t <= x); return k < 0 ? 5 : k + 1; }

  /**
   * One stage per topic, so the feed shows what's coming instead of the whole syllabus:
   *   next   – the next topics the class will reach (previewed before the lecture)
   *   now    – taught in the last few days
   *   unit   – the rest of the unit(s) being taught now
   *   taught – taught earlier in the current unit(s)
   *   recall – earlier units whose MCQ test isn't done yet
   *   done   – units whose MCQ test is done (mark entered in the planner, or its date passed): only the best shorts
   *   later  – units not reached yet
   */
  function plan(now = Date.now()) {
    const data = syllabus(), doc = plannerDoc(), dl = deadlines();
    const lec = db.prepare("SELECT subject, lec_at, data FROM lec_cards WHERE data IS NOT NULL ORDER BY lec_at").all()
      .map((r) => ({...r, d: JSON.parse(r.data)})).filter((r) => r.d.relevant);
    const topicById = new Map(data.topics.map((t) => [t.id, t]));
    // a course-intro lecture names topics from 3+ units: it says nothing about where the class is, so it's left out
    // (not BAD, BUM, ES: their topics exist because a lecture taught them)
    for (const r of lec) r.overview = !ELECTIVES.some((e) => e.id === r.subject) && new Set(r.d.topics.map((t) => topicById.get(t)?.unit).filter(Boolean)).size >= 3;
    const stages = {}, subjects = {};
    for (const sid of [...new Set(data.units.map((u) => u.subject))]) {
      const ts = data.topics.filter((t) => t.subject === sid);
      const marks = doc?.scores?.[sid] || [];
      const examDone = (u) => (marks[u - 1] || []).some((v) => v != null) || now > dl[u - 1] + DAY;
      const segUnit = unitOfDate(now);
      // units the class is on: the date segment's, and any unit a lecture in the last 14 days was about
      const mine = lec.filter((r) => r.subject === sid && !r.overview);
      const recent = mine.filter((r) => now - r.lec_at < 14 * DAY);
      const taughtAt = new Map(); // topic → when it was last taught
      for (const r of mine) for (const t of r.d.topics) taughtAt.set(t, r.lec_at);
      const active = new Set([segUnit]);
      for (const r of recent) for (const t of r.d.topics) if (topicById.get(t)) active.add(topicById.get(t).unit);
      for (const u of [...active]) if (examDone(u) && u !== segUnit) active.delete(u);
      // the class's position: the furthest topic (in syllabus order) of the latest lecture
      const last = recent[recent.length - 1];
      const lastTopics = (last?.d.topics || []).map((t) => topicById.get(t)).filter(Boolean).sort((a, b) => a.unit - b.unit || a.order - b.order);
      const pos = lastTopics[lastTopics.length - 1] || null;
      const inUnit = (u) => ts.filter((t) => t.unit === u).sort((a, b) => a.order - b.order);
      // next: the two topics after the class's position (into the next unit if the unit is finishing), else the first two of the segment's unit
      let next = [];
      if (pos) {
        const rest = inUnit(pos.unit).filter((t) => t.order > pos.order && !taughtAt.has(t.id));
        next = rest.length ? rest.slice(0, 2) : inUnit(pos.unit + 1).slice(0, 2);
      } else next = inUnit(segUnit).filter((t) => !taughtAt.has(t.id)).slice(0, 2);
      // a unit test within a week: preview the next unit's start too
      if (dl[segUnit - 1] - now < 7 * DAY && segUnit < 5) next.push(...inUnit(segUnit + 1).slice(0, 1));
      const nextIds = new Set(next.map((t) => t.id));
      const minActive = Math.min(...active);
      for (const t of ts) {
        let st;
        if (nextIds.has(t.id)) st = "next";
        else if (taughtAt.has(t.id) && now - taughtAt.get(t.id) < 3 * DAY) st = "now";
        else if (active.has(t.unit)) st = taughtAt.has(t.id) ? "taught" : "unit";
        else if (t.unit < minActive || taughtAt.has(t.id)) st = examDone(t.unit) ? "done" : "recall";
        else st = "later";
        stages[t.id] = st;
      }
      subjects[sid] = {units: [...active].sort(), at: pos?.id || null, next: next.map((t) => t.id), examsDone: [1, 2, 3, 4, 5].filter(examDone)};
    }
    // when each topic was last taught in class (for the feed's "you saw this before class" note)
    const taught = {};
    for (const r of lec) if (!r.overview) for (const t of r.d.topics) taught[t] = r.lec_at;
    return {stages, subjects, deadlines: dl, taught};
  }

  // ---------- topics you don't know ----------
  const words = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w.length > 2);
  function guessTopic(text) { // without the AI: the topic whose search words or name share the most words
    const qs = queries(), t = ` ${words(text).join(" ")} `;
    let best = null, bs = 0;
    for (const tp of syllabus().topics) {
      let s = 0;
      for (const k of qs[tp.id]?.k || []) if (t.includes(` ${words(k).join(" ")} `)) s += 3;
      for (const w of words(tp.name)) if (t.includes(` ${w} `)) s += 1;
      if (s > bs) { bs = s; best = tp; }
    }
    return bs >= 2 ? best : null;
  }
  async function fileWeak(text) {
    const data = syllabus();
    if (ai?.hasKey()) {
      try {
        const j = await ai.generate({contents: [{parts: [{text: `A B.Tech Civil student says they don't understand: "${text}".
Which ONE of these syllabus topics is it about (id), or "none" if none fits? Also give a YouTube search (under 7 words) that would find a clear short explainer of exactly that, and 2–4 words its title would contain.
${data.topics.map((t) => `${t.id}: ${t.subject.toUpperCase()} unit ${t.unit}, ${t.name}`).join("\n")}`}]}],
          generationConfig: {responseMimeType: "application/json", temperature: 0.2, responseSchema: {type: "OBJECT",
            properties: {topic: {type: "STRING"}, q: {type: "STRING"}, k: {type: "ARRAY", items: {type: "STRING"}}}, required: ["topic", "q", "k"]}}}, {lite: true});
        const a = JSON.parse((j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("") || "{}");
        const t = data.topics.find((x) => x.id === a.topic);
        return {topic: t?.id || null, q: String(a.q || text).slice(0, 80), k: (a.k || []).map((x) => String(x).toLowerCase().slice(0, 30)).slice(0, 4)};
      } catch (err) {
        console.error(`Topic box: ${err.message}`);
      }
    }
    const t = guessTopic(text);
    return {topic: t?.id || null, q: `${text} explained`.slice(0, 80), k: words(text).slice(0, 3)};
  }

  // ---------- focus: what the feed leans towards ----------
  function focus(now = Date.now()) {
    const cfg = focusCfg();
    const w = {credit: 1, hard: 1, quiz: 2, again: 0.75, weak: 3, lecture: 3, lectureHalfLifeDays: 2, ...(cfg.weights || {})};
    const data = syllabus();
    const top = Math.max(1, ...Object.values(cfg.credits || {}));
    const hard = new Set(cfg.hard || []);
    const out = {};
    const add = (id, v, why) => {
      if (!v) return;
      const f = (out[id] ||= {w: 0, parts: []});
      f.w += v;
      f.parts.push([v, why]);
    };
    for (const t of data.topics) {
      add(t.id, w.credit * ((cfg.credits || {})[t.subject] || 0) / top, `${t.subject.toUpperCase()} is ${cfg.credits?.[t.subject] ?? "?"} credits`);
      if (hard.has(t.id)) add(t.id, w.hard, "Hard topic");
    }
    // quiz answers in the last 30 days: the share you got wrong
    for (const r of db.prepare("SELECT topic, COUNT(*) AS n, SUM(correct = 0) AS wrong FROM answers WHERE at > ? GROUP BY topic").all(now - 30 * DAY)) {
      if (r.n >= 2 && r.wrong) add(r.topic, w.quiz * r.wrong / r.n, "You missed it in quizzes");
    }
    for (const r of db.prepare("SELECT topic, COUNT(*) AS n FROM card_marks WHERE mark = 'again' AND topic IS NOT NULL AND at > ? GROUP BY topic").all(now - 14 * DAY)) {
      add(r.topic, Math.min(2, w.again * r.n), "Flashcard you didn't know");
    }
    for (const r of db.prepare("SELECT topic, text FROM weak WHERE topic IS NOT NULL AND done_at IS NULL AND removed = 0").all()) {
      add(r.topic, w.weak, `You don't know: ${r.text}`.slice(0, 60));
    }
    const lec = new Map(); // topic → its most recent lecture (several lectures on one topic don't stack)
    for (const r of db.prepare("SELECT subject, title, lec_at, data FROM lec_cards WHERE data IS NOT NULL AND lec_at > ?").all(now - 10 * DAY)) {
      const d = JSON.parse(r.data);
      if (!d.relevant) continue;
      const tu = new Map(syllabus().topics.map((t) => [t.id, t.unit]));
      if (!ELECTIVES.some((e) => e.id === r.subject) && new Set(d.topics.map((t) => tu.get(t)).filter(Boolean)).size >= 3) continue; // a course-intro lecture
      const days = Math.max(0, (now - r.lec_at) / DAY);
      const v = w.lecture * Math.pow(0.5, days / w.lectureHalfLifeDays);
      for (const t of d.topics) if (!lec.has(t) || lec.get(t)[0] < v) lec.set(t, [v, days < 1 ? `Today's lecture: ${r.title}` : `Recent lecture: ${r.title}`]);
    }
    for (const [t, [v, why]] of lec) add(t, v, why);
    const res = {};
    for (const [id, f] of Object.entries(out)) {
      // the biggest reason beyond credits names it
      const why = f.parts.filter(([, s]) => !/credits$/.test(s)).sort((a, b) => b[0] - a[0])[0]?.[1] || f.parts[0][1];
      res[id] = {w: Math.round(f.w * 10) / 10, why};
    }
    return res;
  }


  // ---------- knowledge atoms: what you know, fact by fact ----------
  // An atom is one small fact: a quiz question (with its answer) or a lecture flashcard.
  // Its score comes from your reviews while scrolling: quiz answers and Again / Know on cards.
  function atomScore(hist) { // hist: [correct 1/0, ...] oldest first
    if (!hist.length) return null;
    const last = hist[hist.length - 1], recent = hist.slice(-3), wrong = recent.filter((c) => !c).length;
    if (last) return wrong ? 0.6 : (hist.length >= 2 ? 1 : 0.85);
    return hist.some((c) => c) ? 0.35 : 0;
  }
  // Videos watched per topic: your own explainer clips and the YouTube shorts filed under it. A video counts once
  // you've watched 60% of its length; watching it again counts again (up to 3 times a video).
  // v = 1 − 0.65^views: 1 view 0.35, 2 → 0.58, 3 → 0.73, 5 → 0.88 (null = nothing watched).
  function videoStats() {
    const len = new Map(), topicOf = new Map();
    try {
      const cj = JSON.parse(fs.readFileSync(path.join(DATA, "clips.json"), "utf8"));
      for (const c of cj.clips || []) { if (c.topic) { len.set("clip:" + c.id, Math.max(5, (c.end || 0) - (c.start || 0))); topicOf.set("clip:" + c.id, c.topic); } }
    } catch {}
    for (const r of db.prepare("SELECT vid, topic, secs FROM yt").all()) { len.set("yt:" + r.vid, Math.max(5, r.secs || 60)); topicOf.set("yt:" + r.vid, r.topic); }
    const by = new Map();
    for (const r of db.prepare("SELECT clip, video, SUM(secs) AS s FROM events WHERE kind = 'watch' GROUP BY CASE WHEN video LIKE 'yt:%' THEN video ELSE 'clip:' || clip END").all()) {
      const key = r.video.startsWith("yt:") ? r.video : "clip:" + r.clip, t = topicOf.get(key);
      if (!t) continue;
      const plays = r.s / len.get(key), views = Math.min(3, plays >= 0.6 ? Math.max(1, Math.floor(plays + 0.4)) : 0);
      if (!views) continue;
      const o = by.get(t) || {vn: 0, views: 0};
      o.vn++; o.views += views; by.set(t, o);
    }
    for (const o of by.values()) o.v = Math.round((1 - Math.pow(0.65, o.views)) * 100) / 100;
    return by;
  }

  function knowledge() {
    const data = syllabus();
    const vids = videoStats();
    const hardK = new Set(focusCfg().hard || []);
    const stages = plan().stages;
    const hist = new Map(), lastAt = new Map();
    for (const r of db.prepare("SELECT qid, correct, at FROM answers ORDER BY at").all()) {
      if (!hist.has(r.qid)) hist.set(r.qid, []);
      hist.get(r.qid).push(r.correct ? 1 : 0); lastAt.set(r.qid, r.at);
    }
    const atoms = new Map(data.topics.map((t) => [t.id, []]));
    let qs = [];
    try { qs = quiz ? quiz() : []; } catch { qs = []; }
    for (const q of qs) {
      if (q.status === "no" || !atoms.has(q.topic)) continue;
      const h = hist.get(q.id) || [];
      atoms.get(q.topic).push({kind: "quiz", q: q.q, a: q.options?.[0] || "", why: q.why || "", s: atomScore(h), n: h.length, at: lastAt.get(q.id) || null});
    }
    const marks = new Map(db.prepare("SELECT id, mark, at FROM card_marks").all().map((r) => [r.id, r]));
    for (const r of db.prepare("SELECT lecture, title, data FROM lec_cards WHERE data IS NOT NULL").all()) {
      const d = JSON.parse(r.data);
      if (!d?.relevant) continue;
      d.cards.forEach((c, i) => {
        if (!atoms.has(c.topic)) return;
        const m = marks.get(`${hash(r.lecture)}.${i}.${hash(c.q).slice(0, 4)}`);
        atoms.get(c.topic).push({kind: "card", q: c.q, a: c.a, why: `From ${r.title}`, s: m ? (m.mark === "know" ? 1 : 0.1) : null, n: m ? 1 : 0, at: m?.at || null});
      });
    }
    for (const w of db.prepare("SELECT text, topic, at FROM weak WHERE removed = 0 AND done_at IS NULL").all()) {
      if (atoms.has(w.topic)) atoms.get(w.topic).push({kind: "weak", q: w.text, a: "", why: "You said you don't know this", s: 0, n: 1, at: w.at});
    }
    const topics = data.topics.map((t) => {
      const list = atoms.get(t.id), tested = list.filter((a) => a.s !== null);
      const m = tested.length ? tested.reduce((x, a) => x + a.s, 0) / tested.length : null;
      return {id: t.id, name: t.name, subject: t.subject, unit: t.unit, order: t.order ?? 0, stage: stages[t.id] || null,
        m: m === null ? null : Math.round(m * 100) / 100, tested: tested.length, total: list.length, atoms: list,
        v: vids.get(t.id)?.v ?? null, vn: vids.get(t.id)?.vn || 0, views: vids.get(t.id)?.views || 0, hard: hardK.has(t.id)};
    });
    return {units: data.units, topics, at: Date.now()};
  }
  app.get("/api/knowledge", (_req, res) => { res.setHeader("Cache-Control", "no-store"); res.json(knowledge()); });

  // ---------- NotebookLM mind maps, one per lecture, each node scored by your reviews ----------
  // A node's facts: the lecture's flashcards that test it, plus the quiz questions of its syllabus topic.
  // s = how well you know it (0..1, null = not reviewed); parents average their children. hard: from the AI,
  // or a hard topic in focus.json. The planner colours: reviewed → red..green by s; not reviewed → red if hard.
  function mindmaps() {
    const k = knowledge(), byTopic = new Map(k.topics.map((t) => [t.id, t]));
    const hardSet = new Set(focusCfg().hard || []);
    const marks = new Map(db.prepare("SELECT id, mark, at FROM card_marks").all().map((r) => [r.id, r]));
    const rows = new Map(db.prepare("SELECT lecture, data FROM lec_cards WHERE data IS NOT NULL").all().map((r) => [r.lecture, JSON.parse(r.data)]));
    const out = [];
    for (const l of lectures()) {
      if (!l.mindmap || !l.mindmap.t) continue;
      const d = rows.get(l.file) || {};
      const info = new Map((d.nodes || []).map((x) => [x.n, x]));
      const cardAtom = (i) => {
        const c = (d.cards || [])[i - 1];
        if (!c) return null;
        const m = marks.get(`${hash(l.file)}.${i - 1}.${hash(c.q).slice(0, 4)}`);
        return {kind: "card", q: c.q, a: c.a, s: m ? (m.mark === "know" ? 1 : 0.1) : null};
      };
      const walk = (nd, id) => {
        const x = info.get(id) || {};
        const t = x.topic ? byTopic.get(x.topic) : null;
        const atoms = [...(x.cards || []).map(cardAtom).filter(Boolean), ...(t ? t.atoms.filter((a) => a.kind !== "card") : [])];
        const kids = (nd.c || []).map((c, i) => walk(c, id ? `${id}.${i + 1}` : `${i + 1}`));
        const own = atoms.filter((a) => a.s !== null);
        const all = [...own.map((a) => a.s), ...kids.filter((c) => c.s !== null).map((c) => c.s)];
        return {t: nd.t, id, topic: x.topic || null, topicName: t?.name || null, hard: !!x.hard || (x.topic ? hardSet.has(x.topic) : false),
          o: own.length ? Math.round(own.reduce((a, b) => a + b.s, 0) / own.length * 100) / 100 : null,
          v: t ? t.v : null, vn: t ? t.vn : 0,
          s: all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length * 100) / 100 : null,
          atoms: atoms.slice(0, 12), c: kids};
      };
      out.push({lecture: l.file, title: l.title, subject: subjOf(l), no: l.no, at: lecAt(l), tree: walk(l.mindmap, "")});
    }
    return out.sort((a, b) => (b.at || 0) - (a.at || 0));
  }
  app.get("/api/mindmaps", (_req, res) => { res.setHeader("Cache-Control", "no-store"); res.json({maps: mindmaps()}); });

  // ---------- endpoints ----------
  app.get("/api/study", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const data = syllabus();
    const name = (id) => data.topics.find((t) => t.id === id)?.name || null;
    const marks = new Map(db.prepare("SELECT id, mark, at FROM card_marks").all().map((r) => [r.id, r]));
    const lecs = [], cards = [];
    for (const r of db.prepare("SELECT lecture, subject, title, lec_at, data, error FROM lec_cards ORDER BY lec_at DESC").all()) {
      const d = r.data ? JSON.parse(r.data) : null;
      lecs.push({lecture: r.lecture, subject: r.subject, title: r.title, at: r.lec_at, relevant: d?.relevant ?? null, keywords: d?.keywords || [],
        topics: (d?.topics || []).map((t) => ({id: t, name: name(t)})), searches: d?.searches?.map((x) => x.q) || [], error: r.error || null});
      if (!d?.relevant) continue;
      d.cards.forEach((c, i) => {
        const id = `${hash(r.lecture)}.${i}.${hash(c.q).slice(0, 4)}`;
        const m = marks.get(id);
        cards.push({id, lecture: r.title, subject: r.subject, at: r.lec_at, q: c.q, a: c.a, topic: c.topic, topicName: name(c.topic), by: c.by || "ai", mark: m?.mark || null, markedAt: m?.at || null});
      });
    }
    const status = yt.searchStatus();
    const weak = db.prepare("SELECT id, text, topic, q, at, done_at FROM weak WHERE removed = 0 ORDER BY done_at IS NOT NULL, at DESC").all()
      .map((r) => ({...r, topicName: name(r.topic), search: status(`W:${r.id}`)}));
    const f = focus();
    const top = Object.entries(f).sort((a, b) => b[1].w - a[1].w).slice(0, 8).map(([id, v]) => ({id, name: name(id), ...v}));
    const pending = lectures().filter(usable).filter((l) => !lecs.some((x) => x.lecture === l.file)).length;
    res.json({cards, lectures: lecs, weak, focus: top, pending, running, error: lastError, ai: !!ai?.hasKey()});
  });
  app.post("/api/study/run", (_req, res) => { processLectures(); res.json({ok: true}); });
  app.post("/api/study/mark", (req, res) => {
    const {id, mark, topic, at} = req.body || {};
    if (typeof id !== "string" || !/^[\w.]{1,40}$/.test(id)) return res.status(400).json({ok: false});
    const when = Number(at) || Date.now();
    const cur = db.prepare("SELECT at FROM card_marks WHERE id = ?").get(id);
    if (cur && cur.at > when) return res.json({ok: true, stale: true});
    if (mark === "know" || mark === "again") {
      db.prepare("INSERT INTO card_marks (id, topic, mark, at) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET mark = excluded.mark, at = excluded.at, topic = excluded.topic")
        .run(id, typeof topic === "string" ? topic : null, mark, when);
    } else db.prepare("DELETE FROM card_marks WHERE id = ?").run(id);
    res.json({ok: true});
  });
  app.post("/api/weak", async (req, res) => {
    const text = String(req.body?.text || "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (text.length < 3) return res.status(400).json({ok: false, error: "Type a topic"});
    const f = await fileWeak(text);
    const id = hash(`${text}|${Date.now()}`);
    db.prepare("INSERT INTO weak (id, text, topic, q, at) VALUES (?, ?, ?, ?, ?)").run(id, text, f.topic, f.q, Date.now());
    let queued = false;
    if (f.topic) queued = yt.queueSearch({key: `W:${id}`, label: f.q, q: f.q, topic: f.topic, k: f.k, why: `you don't know: ${text}`.slice(0, 80)});
    res.json({ok: true, id, topic: f.topic, topicName: syllabus().topics.find((t) => t.id === f.topic)?.name || null, queued});
  });
  app.post("/api/weak/done", (req, res) => {
    const {id, done, removed} = req.body || {};
    if (typeof id !== "string") return res.status(400).json({ok: false});
    if (removed) db.prepare("UPDATE weak SET removed = 1 WHERE id = ?").run(id);
    else db.prepare("UPDATE weak SET done_at = ? WHERE id = ?").run(done ? Date.now() : null, id);
    res.json({ok: true});
  });

  return {focus, plan};
}
