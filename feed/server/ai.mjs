// The AI check: Gemini watches each found YouTube short (from its public link: nothing is downloaded)
// and says which syllabus topic it really teaches, how clearly, in what style and language.
// Clear matches go into the feed by themselves; clear misses are rejected; the rest wait on the Review tab.
//
// - The key is read from feed/.env (GEMINI_API_KEY=...) on each call and only sent to Google's API.
// - What is sent: the video's YouTube link and the syllabus topic names. Nothing about you.
// - GEMINI_MODEL in feed/.env picks the model (default: Google's current Flash model).
import fs from "node:fs";
import path from "node:path";

const API = "https://generativelanguage.googleapis.com/v1beta/";
const GAP_MS = 7000;            // about 8 requests a minute, inside the free tier's limit
const PER_DAY = 1000;           // attempts a day, all models together (each free-tier model also has its own ~20 a day)
const APPROVE_CONF = 0.7, APPROVE_CLARITY = 6, REJECT_CLARITY = 3;
const OLD_YEARS = 3;            // older than this: never approved by itself, you decide on the Review tab
const TIMEOUT_MS = 150000;      // a model that hasn't answered in 2½ minutes is treated as busy

const STYLES = ["animated_explainer", "whiteboard", "paper_solving", "talking_head", "site_footage", "slides", "other"];
const LANGS = ["en", "hi", "en_hi_mixed", "gu", "other", "none"];

export function setupAi(app, db, {FEED, DATA, syl}) {
  db.exec("CREATE TABLE IF NOT EXISTS ai_usage (day TEXT PRIMARY KEY, calls INTEGER NOT NULL)");
  const env = (name) => {
    try {
      const m = fs.readFileSync(path.join(FEED, ".env"), "utf8").match(new RegExp(`^\\s*${name}\\s*=\\s*(.+?)\\s*$`, "m"));
      if (m) return m[1].replace(/^["']|["']$/g, "") || null;
    } catch {}
    return process.env[name] || null;
  };
  const key = () => env("GEMINI_API_KEY");
  const day = () => new Intl.DateTimeFormat("en-CA", {timeZone: "America/Los_Angeles"}).format(new Date());
  const calls = () => db.prepare("SELECT calls FROM ai_usage WHERE day = ?").get(day())?.calls || 0;
  const count = () => db.prepare("INSERT INTO ai_usage (day, calls) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET calls = calls + 1").run(day());
  const queries = () => syl.queries();
  const syllabus = () => syl.syllabus();

  let model = null;      // the model that answered last
  const spent = new Map(); // model → Pacific day its free daily allowance ran out
  let lastError = "";
  let pausedUntil = 0;

  async function api(pathname, body) {
    const r = await fetch(new URL(pathname, API), {
      method: body ? "POST" : "GET",
      headers: {"x-goog-api-key": key(), "content-type": "application/json"},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch((e) => e);
    if (r instanceof Error) {
      if (r.name === "TimeoutError" || r.name === "AbortError") throw Object.assign(new Error("The model took too long"), {status: 503});
      throw Object.assign(new Error(`Couldn't reach Google's AI API (${r.cause?.code || r.message}). Is the Mac online?`), {retry: 5 * 60e3});
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = j?.error?.message || `http ${r.status}`;
      const e = new Error(msg);
      e.status = r.status;
      if (r.status === 429) e.retry = /per ?day|daily|PerDay/i.test(msg) ? 3 * 3600e3 : 70e3;
      else if (r.status >= 500) e.retry = 2 * 60e3;
      throw e;
    }
    return j;
  }

  // the models: GEMINI_MODEL, else Google's current Flash plus the numbered Flash models, newest first.
  // When one is busy (503 "high demand") or out of its per-minute quota, the next one is tried.
  let models = null;
  async function pickModels() {
    if (models) return models;
    const want = env("GEMINI_MODEL");
    if (want) return (models = [want.replace(/^models\//, "")]);
    const j = await api("models?pageSize=200");
    const names = (j.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m) => m.name.replace(/^models\//, ""));
    const byVersion = (re) => names.filter((n) => re.test(n)).sort((a, b) => parseFloat(b.slice(7)) - parseFloat(a.slice(7)));
    // full Flash models first, then the Lite ones (each has its own free daily allowance)
    models = [...names.filter((n) => n === "gemini-flash-latest"), ...byVersion(/^gemini-\d+(\.\d+)?-flash$/),
      ...names.filter((n) => n === "gemini-flash-lite-latest"), ...byVersion(/^gemini-\d+(\.\d+)?-flash-lite$/)];
    if (!models.length) models = ["gemini-flash-latest"];
    return models;
  }

  // one request, trying the models in turn (lite first for small text jobs like ranking news)
  async function generate(body, {lite = false} = {}) {
    if (!key()) throw Object.assign(new Error("No GEMINI_API_KEY in feed/.env"), {status: 401});
    let list = (await pickModels()).filter((m) => spent.get(m) !== day());
    if (lite) list = [...list.filter((m) => /lite/.test(m)), ...list.filter((m) => !/lite/.test(m))];
    if (!list.length) throw Object.assign(new Error("Every model's free AI checks for today are used up; more after midnight Pacific time."), {retry: 3600e3});
    let last = null;
    for (const m of list) {
      count();
      try {
        const j = await api(`models/${m}:generateContent`, body);
        model = m;
        return j;
      } catch (err) {
        last = err;
        if (err.status === 429 && /per ?day|daily|PerDay/i.test(err.message)) { spent.set(m, day()); continue; } // this model is done for today
        const busy = err.status === 503 || (err.status === 429 && !/per ?day|daily|PerDay/i.test(err.message)) || (err.status === 404 && /model/i.test(err.message));
        if (!busy) throw err;
      }
    }
    throw last;
  }

  function prompt(row, data) {
    const unitName = (s, u) => data.units.find((x) => x.subject === s && x.unit === u)?.name || "";
    const topics = data.topics.map((t) => `${t.id}: ${t.subject.toUpperCase()} unit ${t.unit} (${unitName(t.subject, t.unit)}), ${t.name}`).join("\n");
    const spicy = row.kind === "spicy" ? (queries()._spicy || []).find((x) => x.id === row.searched) : null;
    const searched = spicy ? spicy.q : data.topics.find((t) => t.id === row.searched)?.name || "";
    const spicyNote = spicy ? `

This is for the feed's SPICY shelf: videos that are fun to watch (games like GTA, AI and new technology, viral collapses, mega-projects,
record-breaking buildings, current news) but still connect to the syllabus. It does NOT have to be a lesson. Here:
- topic: the syllabus topic whose idea the video shows at work (for example a collapsing parking deck shows punching shear in a flat slab;
  GTA's city shows structural layout; a shake table shows earthquake resistant design; a megaproject's overrun shows construction economics),
  or "none" if the link would be far-fetched.
- teaches: true if a civil engineering student watching it would genuinely see that topic's idea in it (the link is real, not just a word).
- clarity: how watchable and correct it is (10 = gripping and correct; 1 = clickbait, fake, AI slop or misleading).
- summary: one sentence that starts with what it shows, then "Syllabus link:" and the idea it shows.${spicy.meme ? `

It is for the MEME slot: a funny short a civil engineering student would actually laugh at and share, with the joke resting on a
real syllabus idea (an estimate against the final bill, a site engineer reading drawings, an overloaded slab, the architect's
cantilever, a valuer's report). Judge it with good taste:
- clarity here is how genuinely funny and well made it is: 10 = clever, fresh, relatable, well timed; 5 = mildly amusing;
  1 = canned laugh track, old reaction-laugh compilations, cringe skits, low-effort reposts or watermarked copies, AI slop,
  rage bait or anything mean or unsafe on a real site.
- teaches: true only if the joke really rests on that topic's idea (a joke a student gets because they know the topic).` : ""}` : "";
    return `You are checking a YouTube short for a B.Tech Civil Engineering student's study feed (five subjects: DRCS = design of reinforced concrete structures; PPV = estimation, costing, construction economics and valuation; BAD = basic architectural design; BUM = building utilities management (plumbing, drainage, electrical, HVAC, fire safety, lifts); ES = entrepreneurship. BAD, BUM and ES topics come from the student's lecture notes).
Watch the whole video: pictures and sound.

The syllabus topics (id: subject, unit, topic):
${topics}

This video was found by searching for: "${searched}". Its title: "${row.title}".

Answer:
- topic: the id of the ONE topic above that this video actually teaches (explains, so that a student learns it), or "none" if it teaches none of them. Mentioning a word is not teaching.
- teaches: true only if it really explains that topic correctly.
- confidence: 0 to 1, how sure you are of topic and teaches.
- clarity: 1 to 10, how clearly and correctly it explains it for a student revising for MCQs (10 = crystal clear, correct, well paced, easy to follow; 1 = confusing, wrong, or just music over pictures).
- style: "animated_explainer" (3D or 2D animation that shows how something works or is built, story-like, like "How Ancient Engineers Built Anji Bridge"), "paper_solving" (someone working through a numerical, a sum or an exam / question paper by hand on paper, a notebook or a board), "whiteboard" (a concept taught by handwriting or drawing on a board, not solving a paper), "talking_head", "site_footage" (real site video), "slides" (text or slides), or "other".
- language: the spoken language: "en", "hi", "en_hi_mixed", "gu", "other", or "none" (no speech).
- summary: one sentence on what it shows.
- problems: any factual errors or code mistakes (IS 456, IS 1893, IS 1200 etc.), or "" if none.${spicyNote}`;
  }

  const schema = {
    type: "OBJECT",
    properties: {
      topic: {type: "STRING"}, teaches: {type: "BOOLEAN"}, confidence: {type: "NUMBER"}, clarity: {type: "INTEGER"},
      style: {type: "STRING", enum: STYLES}, language: {type: "STRING", enum: LANGS}, summary: {type: "STRING"}, problems: {type: "STRING"},
    },
    required: ["topic", "teaches", "confidence", "clarity", "style", "language", "summary", "problems"],
  };
  // (no "said" + "mcq" any more: the question after each short was removed on 14 Dec 2026, the owner found it boring
  // and sometimes off-subject; old answers stay in yt.ai_said / ai_mcq, unused)

  async function check(row) {
    const data = syllabus();
    const body = {
      contents: [{parts: [{file_data: {file_uri: `https://www.youtube.com/watch?v=${row.vid}`}}, {text: prompt(row, data)}]}],
      generationConfig: {responseMimeType: "application/json", responseSchema: schema, temperature: 0.2, mediaResolution: "MEDIA_RESOLUTION_LOW"},
    };
    const j = await generate(body);
    const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
    const a = JSON.parse(text);
    const valid = data.topics.some((t) => t.id === a.topic);
    const topic = valid ? a.topic : null;
    const conf = Math.max(0, Math.min(1, Number(a.confidence) || 0));
    const clarity = Math.max(1, Math.min(10, Math.round(Number(a.clarity) || 1)));
    const teaches = !!a.teaches && !!topic;
    const style = STYLES.includes(a.style) ? a.style : "other";
    const lang = LANGS.includes(a.language) ? a.language : "other";
    const english = lang === "en" || lang === "none";
    // ranking: the reference style first, then clarity, English a little ahead of Hindi
    const guessedEn = row.lang === "en" ? 1 : row.lang === "" || row.lang == null ? 0.7 : 0;
    let bonus = {animated_explainer: 2, whiteboard: 0.5, paper_solving: -2, site_footage: 0.3, talking_head: 0, slides: -0.5, other: -0.3}[style];
    bonus += (clarity - 6) * 0.4 + (english ? 1 : lang === "en_hi_mixed" ? 0.5 : 0) - guessedEn;
    if (!teaches) bonus -= 3;
    db.prepare(`UPDATE yt SET ai_topic = ?, ai_conf = ?, ai_teaches = ?, ai_style = ?, ai_lang = ?, ai_clarity = ?, ai_summary = ?, ai_problems = ?,
      ai_at = ?, ai_error = NULL, ai_bonus = ? WHERE vid = ?`)
      .run(topic, conf, teaches ? 1 : 0, style, lang, clarity, String(a.summary || "").slice(0, 400), String(a.problems || "").slice(0, 400),
        Date.now(), Math.round(bonus * 10) / 10, row.vid);
    // decide, unless you already did
    const okLang = ["en", "hi", "en_hi_mixed", "gu", "none"].includes(lang);
    const old = !!row.published && Date.now() - row.published > OLD_YEARS * 365.25 * 24 * 3600e3;
    // approved for its 1M+ views without review: taken out again if it doesn't teach the topic
    if (row.status === "ok" && row.decided_by === "views" && (style === "paper_solving" || (!teaches && conf >= 0.6))) {
      db.prepare("UPDATE yt SET status = 'no', decided_at = ?, decided_by = 'ai' WHERE vid = ?").run(Date.now(), row.vid);
      return "removed (1M+ views, but not the syllabus)";
    }
    if (row.status === "new" && !row.decided_by && row.kind === "spicy") { // spicy: a real link and watchable is enough; no age rule
      const meme = !!(queries()._spicy || []).find((x) => x.id === row.searched)?.meme;
      if (style !== "paper_solving" && teaches && conf >= 0.6 && clarity >= (meme ? 7 : 5) && okLang) {
        db.prepare("UPDATE yt SET status = 'ok', topic = ?, decided_at = ?, decided_by = 'ai' WHERE vid = ?").run(topic, Date.now(), row.vid);
        return "approved (spicy)";
      }
      if (style === "paper_solving" || (!teaches && conf >= 0.6) || clarity <= (meme ? 5 : 3) || !okLang) {
        db.prepare("UPDATE yt SET status = 'no', decided_at = ?, decided_by = 'ai' WHERE vid = ?").run(Date.now(), row.vid);
        return "rejected (spicy)";
      }
      if (topic && topic !== row.topic) db.prepare("UPDATE yt SET topic = ? WHERE vid = ?").run(topic, row.vid);
      return "to review (spicy)";
    }
    if (row.status === "new" && !row.decided_by) {
      if (style === "paper_solving") { // you don't want people solving papers by hand
        db.prepare("UPDATE yt SET status = 'no', decided_at = ?, decided_by = 'ai' WHERE vid = ?").run(Date.now(), row.vid);
        return "rejected (paper solving)";
      }
      if (teaches && conf >= APPROVE_CONF && clarity >= APPROVE_CLARITY && okLang && !old) {
        db.prepare("UPDATE yt SET status = 'ok', topic = ?, decided_at = ?, decided_by = 'ai' WHERE vid = ?").run(topic, Date.now(), row.vid);
        return "approved";
      }
      if ((!teaches && conf >= 0.6) || clarity <= REJECT_CLARITY || !okLang) {
        db.prepare("UPDATE yt SET status = 'no', decided_at = ?, decided_by = 'ai' WHERE vid = ?").run(Date.now(), row.vid);
        return "rejected";
      }
      if (topic && topic !== row.topic) db.prepare("UPDATE yt SET topic = ? WHERE vid = ?").run(topic, row.vid); // file it where the AI says
    }
    return "to review";
  }

  // work through the unchecked shorts, best first: the ones waiting for review, then approved ones
  let running = false;
  async function drain() {
    if (running || !key() || Date.now() < pausedUntil) return;
    running = true;
    try {
      for (;;) {
        if (calls() >= PER_DAY) { pausedUntil = Date.now() + 3600e3; lastError = "Today's AI checks are used up; more tomorrow."; break; }
        const row = db.prepare(`SELECT vid, topic, searched, title, status, lang, decided_by, published, kind FROM yt
          WHERE ai_at IS NULL AND status IN ('new', 'ok') AND (ai_error IS NULL OR ai_error NOT LIKE 'skip:%')
          ORDER BY status = 'new' DESC, views >= 1000000 DESC, score DESC LIMIT 1`).get(); // 1M+ first: they skip review once checked
        if (!row) break;
        try {
          const what = await check(row);
          lastError = "";
          console.log(`AI check ${row.vid}: ${what}`);
        } catch (err) {
          lastError = err.message;
          if (err.retry) { pausedUntil = Date.now() + err.retry; console.error(`AI check paused: ${err.message}`); break; }
          if ([400, 401, 403].includes(err.status) && /api key|API_KEY|permission|billing/i.test(err.message)) {
            pausedUntil = Date.now() + 30 * 60e3; // the key itself: no point trying the next video
            console.error(`AI check: ${err.message}`);
            break;
          }
          // this video can't be checked (private to the API, too long, bad answer): mark it and move on
          db.prepare("UPDATE yt SET ai_error = ? WHERE vid = ?").run(`skip: ${err.message.slice(0, 200)}`, row.vid);
        }
        await new Promise((r) => setTimeout(r, GAP_MS));
      }
    } catch (err) {
      lastError = err.message; // e.g. the model list couldn't be read
      pausedUntil = Date.now() + 5 * 60e3;
      console.error(`AI check paused: ${err.message}`);
    } finally {
      running = false;
    }
  }
  setTimeout(() => drain(), 12000);
  setInterval(() => drain(), 10 * 60e3);

  app.get("/api/ai/status", (_req, res) => {
    const c = db.prepare(`SELECT SUM(ai_at IS NOT NULL) AS checked, SUM(ai_at IS NULL AND status IN ('new','ok') AND (ai_error IS NULL OR ai_error NOT LIKE 'skip:%')) AS waiting,
      SUM(decided_by = 'ai' AND status = 'ok') AS approved, SUM(decided_by = 'ai' AND status = 'no') AS rejected FROM yt`).get();
    res.json({key: !!key(), model, running, today: calls(), perDay: PER_DAY, pausedUntil, error: lastError, ...c});
  });
  app.post("/api/ai/run", (_req, res) => { pausedUntil = 0; drain(); res.json({ok: true}); });

  return {drain, generate, hasKey: () => !!key()};
}
