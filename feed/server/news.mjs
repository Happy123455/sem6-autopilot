// News: searches tied to the syllabus units (data/news_queries.json), every 3 hours, from Bing News's
// public RSS feed (newest first; each item links straight to the article and usually has a photo).
// The AI reads the headlines in one batch and keeps the accurate, real ones (breakthroughs, failures,
// projects, AI in construction), and for each one writes an emoji, a three-beat "glance" story and the
// kind of picture to animate. Each kept story's photo (the article's own preview image) is copied to the
// Mac, made small, and served from /newsimg.
// Only the search words go to Bing, only headlines to the AI, and only article pages are read for photos.
import express from "express";
import crypto from "node:crypto";
import {execFile} from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const EVERY_MS = 3 * 3600e3;
const KEEP_DAYS = 60;
const BATCH = 30;
const MIN_SCORE = 5;
export const SCENES = ["quake", "collapse", "print3d", "ai", "money", "prices", "bridge", "road", "tank", "wall", "slab", "tower", "robot", "house", "water", "code", "other"];
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";

export const rssUrl = (q) => `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=en-IN&cc=IN&qft=${encodeURIComponent('sortbydate="1"')}&count=30`;

const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, "&").trim();

export function parseRss(xml) {
  const out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const get = (tag) => { const x = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(m[1]); return x ? decode(x[1]) : ""; };
    let link = get("link");
    try { link = new URL(link).searchParams.get("url") || link; } catch {} // Bing's click link carries the article's address
    const title = get("title");
    if (title && /^https?:/.test(link)) {
      out.push({title, link, source: get("News:Source") || get("source"), published: Date.parse(get("pubDate")) || null,
        thumb: get("News:Image") || null, desc: get("description").slice(0, 300)});
    }
  }
  return out;
}

export function setupNews(app, db, {DATA, ai, syl}) {
  db.exec(`CREATE TABLE IF NOT EXISTS news (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, link TEXT NOT NULL, source TEXT, published INTEGER,
    q TEXT, unit TEXT, found_at INTEGER NOT NULL,
    ai_at INTEGER, ai_keep INTEGER, ai_score REAL, ai_topic TEXT, ai_note TEXT, ai_kind TEXT,
    hidden INTEGER DEFAULT 0, read_at INTEGER
  )`);
  const cols = new Set(db.prepare("PRAGMA table_info(news)").all().map((c) => c.name));
  for (const c of ["thumb TEXT", "descr TEXT", "img TEXT", "img_local TEXT", "img_tried INTEGER", "ai_emoji TEXT", "ai_beats TEXT", "ai_scene TEXT",
    "ai_say TEXT", "audio TEXT", "audio_starts TEXT", "audio_dur REAL", "audio_tried INTEGER"]) {
    if (!cols.has(c.split(" ")[0])) db.exec(`ALTER TABLE news ADD COLUMN ${c}`);
  }
  // the first version used Google News links, which don't lead to the article or its photo: replaced by Bing's
  db.exec("DELETE FROM news WHERE link LIKE 'https://news.google.com/%'");
  const IMG = path.join(DATA, "news_img");
  const AUD = path.join(DATA, "news_audio");
  fs.mkdirSync(IMG, {recursive: true});
  fs.mkdirSync(AUD, {recursive: true});
  app.use("/newsimg", express.static(IMG, {maxAge: "7d"}));
  app.use("/newsaudio", express.static(AUD, {maxAge: "7d"}));

  const queries = () => { try { return JSON.parse(fs.readFileSync(path.join(DATA, "news_queries.json"), "utf8")).queries || []; } catch { return []; } };
  const syllabus = () => syl.syllabus();
  let status = {last: 0, added: 0, error: "", ranking: false, photos: false, narrating: false};
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function fetchAll() {
    const ins = db.prepare(`INSERT OR IGNORE INTO news (id, title, link, source, published, q, unit, found_at, thumb, descr) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    let added = 0;
    for (const {q, unit} of queries()) {
      try {
        const r = await fetch(rssUrl(q), {headers: {"user-agent": UA}, signal: AbortSignal.timeout(20000)});
        if (!r.ok) throw new Error(`Bing News ${r.status}`);
        const now = Date.now();
        for (const it of parseRss(await r.text()).slice(0, 20)) {
          if (it.published && now - it.published > 45 * 864e5) continue; // only recent news
          // the same story from several searches is one row (by its title)
          const id = crypto.createHash("sha1").update(it.title.toLowerCase().replace(/\W+/g, " ")).digest("hex").slice(0, 12);
          added += Number(ins.run(id, it.title, it.link, it.source, it.published, q, unit, now, it.thumb, it.desc).changes);
        }
        status.error = "";
      } catch (err) {
        status.error = `News search: ${err.message}`;
      }
      await wait(1500);
    }
    db.prepare("DELETE FROM news WHERE COALESCE(published, found_at) < ?").run(Date.now() - KEEP_DAYS * 864e5);
    for (const f of fs.readdirSync(IMG)) { // photos and narration of stories that are gone
      if (!db.prepare("SELECT 1 FROM news WHERE img_local = ?").get(f)) fs.rmSync(path.join(IMG, f), {force: true});
    }
    for (const f of fs.readdirSync(AUD)) {
      if (!db.prepare("SELECT 1 FROM news WHERE audio = ?").get(f)) fs.rmSync(path.join(AUD, f), {force: true});
    }
    status = {...status, last: Date.now(), added};
    if (added) console.log(`News: ${added} new headlines`);
    await rank();
    await photos();
    await narrate();
  }

  // the AI reads new headlines in batches: keep or drop, a score, the topic, an emoji, a 3-beat glance and a scene
  async function rank() {
    if (!ai?.hasKey() || status.ranking) return;
    status.ranking = true;
    try {
      for (let round = 0; round < 6; round++) {
        const rows = db.prepare("SELECT id, title, source, descr FROM news WHERE ai_at IS NULL ORDER BY published DESC LIMIT ?").all(BATCH);
        if (!rows.length) break;
        const data = syllabus();
        const topics = data.topics.map((t) => `${t.id}: ${t.subject.toUpperCase()} unit ${t.unit}, ${t.name}`).join("\n");
        const list = rows.map((r, i) => `${i}. [${r.source}] ${r.title}${r.descr ? ` — ${r.descr.slice(0, 160)}` : ""}`).join("\n");
        const body = {
          contents: [{parts: [{text: `You pick news for a B.Tech Civil Engineering student (subjects: DRCS = design of reinforced concrete structures; PPV = estimation, costing, construction economics, valuation).
They want accurate, real news that connects to their syllabus: engineering breakthroughs, AI and new technology in design and construction, structural failures and what caused them, big projects, costs and prices, codes.
Drop: ads, PR fluff, stock tips, opinion blogs, lawsuits, politics with no engineering in it, crime, rumours, clickbait, duplicates, anything not really about civil engineering.

Syllabus topics (id: subject, unit, topic):
${topics}

Headlines (with the start of each article):
${list}

For EVERY headline give:
- i (its number), keep (true/false), score (0-10: how worth reading it is for this student; 10 = a real breakthrough or a failure that teaches a syllabus idea)
- topic (the topic id it connects to, or "none"), kind ("breakthrough", "ai", "failure", "project", "prices", "code", "other")
- emoji: 1 or 2 emojis that sum it up
- note: one plain sentence on what it means for their syllabus ("" if not kept)
- beats: for kept ones, exactly 3 very short lines (at most 9 words each), each starting with one emoji, that tell the story at a glance:
  1) what happened, 2) how it works or why it happened, 3) the syllabus idea it shows. Plain words, no hype. [] if not kept.
- say: for kept ones, exactly 3 short spoken sentences, one per beat (same order), at most 16 words each, for a narrator to read aloud
  to a student: plain English, no emojis, no hype, numbers written so they read well. [] if not kept.
- scene: the picture to animate, one of: ${SCENES.join(", ")} (quake = earthquake shaking a building; collapse = a structure failing; print3d = 3D-printed walls;
  ai = AI / software; money = costs, budgets, overruns; prices = material prices; tank = water tank; wall = retaining wall / landslide; slab = floor slab / parking deck;
  tower = tall building; robot = machines on site; house = housing; water = flood / dam; code = codes and standards).`}]}],
          generationConfig: {
            responseMimeType: "application/json", temperature: 0.3,
            responseSchema: {type: "ARRAY", items: {type: "OBJECT", properties: {
              i: {type: "INTEGER"}, keep: {type: "BOOLEAN"}, score: {type: "NUMBER"}, topic: {type: "STRING"}, kind: {type: "STRING"},
              emoji: {type: "STRING"}, note: {type: "STRING"}, beats: {type: "ARRAY", items: {type: "STRING"}},
              say: {type: "ARRAY", items: {type: "STRING"}}, scene: {type: "STRING", enum: SCENES},
            }, required: ["i", "keep", "score", "topic", "kind", "emoji", "note", "beats", "say", "scene"]}},
          },
        };
        const j = await ai.generate(body, {lite: true});
        const a = JSON.parse((j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("") || "[]");
        const valid = new Set(data.topics.map((t) => t.id));
        const up = db.prepare(`UPDATE news SET ai_at = ?, ai_keep = ?, ai_score = ?, ai_topic = ?, ai_kind = ?, ai_note = ?, ai_emoji = ?, ai_beats = ?, ai_scene = ?,
          ai_say = ? WHERE id = ?`);
        const now = Date.now();
        const seen = new Set();
        for (const x of Array.isArray(a) ? a : []) {
          const r = rows[x.i];
          if (!r || seen.has(r.id)) continue;
          seen.add(r.id);
          const beats = (Array.isArray(x.beats) ? x.beats : []).map((b) => String(b).slice(0, 90)).slice(0, 3);
          up.run(now, x.keep ? 1 : 0, Math.max(0, Math.min(10, Number(x.score) || 0)), valid.has(x.topic) ? x.topic : null,
            String(x.kind || "other").slice(0, 20), String(x.note || "").slice(0, 300), String(x.emoji || "").slice(0, 16),
            JSON.stringify(beats), SCENES.includes(x.scene) ? x.scene : "other",
            JSON.stringify((Array.isArray(x.say) ? x.say : []).map((b) => String(b).slice(0, 160)).slice(0, 3)), r.id);
        }
        // a headline the AI skipped is marked so it isn't sent again and again
        for (const r of rows) if (!seen.has(r.id)) up.run(now, 0, 0, null, "other", "", "", "[]", "other", "[]", r.id);
        console.log(`News: AI read ${rows.length} headlines`);
      }
    } catch (err) {
      status.error = `News AI: ${err.message.slice(0, 200)}`;
    } finally {
      status.ranking = false;
    }
  }

  // each kept story's photo: the article's own preview image (og:image), else Bing's thumbnail; made 640 px wide
  const resize = (from, to) => new Promise((res) => execFile("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "70", "-Z", "640", from, "--out", to],
    {timeout: 20000}, (err) => res(!err)));
  async function pageImage(url) {
    try {
      const r = await fetch(url, {headers: {"user-agent": UA, accept: "text/html"}, redirect: "follow", signal: AbortSignal.timeout(12000)});
      if (!r.ok || !/html/.test(r.headers.get("content-type") || "")) return null;
      const html = (await r.text()).slice(0, 400000);
      for (const re of [/<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]*content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["']/i]) {
        const m = re.exec(html);
        if (m) return new URL(decode(m[1]), r.url).href;
      }
    } catch {}
    return null;
  }
  async function photos() {
    if (status.photos) return;
    status.photos = true;
    try {
      const rows = db.prepare(`SELECT id, link, thumb FROM news WHERE ai_keep = 1 AND ai_score >= ? AND img_tried IS NULL AND hidden = 0
        ORDER BY published DESC LIMIT 80`).all(MIN_SCORE);
      for (const r of rows) {
        let img = await pageImage(r.link);
        let file = null;
        for (const src of [img, r.thumb].filter(Boolean)) {
          try {
            const res = await fetch(src, {headers: {"user-agent": UA}, signal: AbortSignal.timeout(15000)});
            if (!res.ok || !/image/.test(res.headers.get("content-type") || "")) continue;
            const buf = Buffer.from(await res.arrayBuffer());
            if (buf.length < 2000 || buf.length > 15e6) continue;
            const tmp = path.join(IMG, `${r.id}.tmp`);
            fs.writeFileSync(tmp, buf);
            const ok = await resize(tmp, path.join(IMG, `${r.id}.jpg`));
            fs.rmSync(tmp, {force: true});
            if (ok) { file = `${r.id}.jpg`; img = src; break; }
          } catch {}
        }
        db.prepare("UPDATE news SET img = ?, img_local = ?, img_tried = ? WHERE id = ?").run(img || r.thumb || null, file, Date.now(), r.id);
        await wait(800);
      }
      if (rows.length) console.log(`News: photos for ${rows.length} stories`);
    } finally {
      status.photos = false;
    }
  }

  // a short narration for each kept story, in the videos' voice (Kokoro am_michael, ../tts/news_tts.py), synced to the beats
  const TTS = path.resolve(DATA, "../../tts");
  async function narrate() {
    let more = false;
    if (status.narrating || !fs.existsSync(path.join(TTS, "venv/bin/python"))) return;
    status.narrating = true;
    try {
      const rows = db.prepare(`SELECT id, ai_beats, ai_say FROM news WHERE ai_keep = 1 AND ai_score >= ? AND audio IS NULL AND audio_tried IS NULL AND hidden = 0
        ORDER BY published DESC LIMIT 60`).all(MIN_SCORE);
      const items = rows.map((r) => {
        const say = JSON.parse(r.ai_say || "[]");
        return {id: r.id, lines: say.length ? say : JSON.parse(r.ai_beats || "[]")};
      }).filter((x) => x.lines.length);
      if (!items.length) return;
      const tmp = path.join(AUD, `batch-${Date.now()}.json`);
      fs.writeFileSync(tmp, JSON.stringify(items));
      const out = await new Promise((res) => execFile(path.join(TTS, "venv/bin/python"), ["news_tts.py", tmp, AUD, "1.08"],
        {cwd: TTS, timeout: 20 * 60e3, maxBuffer: 8e6}, (err, stdout, stderr) => {
          if (err) console.error(`News narration: ${(stderr || err.message).slice(-300)}`);
          try { res(JSON.parse(String(stdout).trim().split("\n").pop() || "{}")); } catch { res({}); }
        }));
      fs.rmSync(tmp, {force: true});
      const up = db.prepare("UPDATE news SET audio = ?, audio_starts = ?, audio_dur = ?, audio_tried = ? WHERE id = ?");
      for (const r of items) {
        const a = out[r.id];
        up.run(a?.file || null, a ? JSON.stringify(a.starts) : null, a?.dur ?? null, Date.now(), r.id);
      }
      console.log(`News: narrated ${Object.keys(out).length} stories`);
      more = rows.length === 60 && Object.keys(out).length > 0;
    } finally {
      status.narrating = false;
    }
    if (more) setTimeout(narrate, 2000); // the rest, in batches, so a long backlog doesn't hold up the news
  }

  setTimeout(fetchAll, 20000);
  setInterval(fetchAll, EVERY_MS);

  // the list: AI-kept headlines by score and freshness. Not yet read by the AI: shown after, plainly.
  app.get("/api/news", (_req, res) => {
    const rows = db.prepare(`SELECT id, title, link, source, published, unit, ai_at, ai_keep, ai_score, ai_topic, ai_note, ai_kind,
      ai_emoji, ai_beats, ai_scene, img, img_local, thumb, read_at, audio, audio_starts, audio_dur FROM news
      WHERE hidden = 0 AND (ai_at IS NULL OR (ai_keep = 1 AND ai_score >= ?)) ORDER BY COALESCE(published, found_at) DESC LIMIT 400`).all(MIN_SCORE);
    const now = Date.now();
    const rank = (r) => (r.ai_at ? r.ai_score : 4) - Math.min(6, (now - (r.published || now)) / (5 * 864e5));
    rows.sort((a, b) => rank(b) - rank(a));
    const out = rows.slice(0, 150).map(({img_local, img, thumb, ai_beats, audio, audio_starts, ...r}) => ({
      ...r, img: img_local ? `/newsimg/${img_local}` : null, img_remote: img || thumb || null, ai_beats: JSON.parse(ai_beats || "[]"),
      audio: audio ? `/newsaudio/${audio}` : null, audio_starts: JSON.parse(audio_starts || "[]"),
    }));
    res.json({rows: out, queries: queries(), status: {...status, next: status.last + EVERY_MS}});
  });
  app.post("/api/news/mark", (req, res) => {
    const {id, read, hidden} = req.body || {};
    if (typeof id !== "string") return res.status(400).json({ok: false});
    if (read) db.prepare("UPDATE news SET read_at = COALESCE(read_at, ?) WHERE id = ?").run(Number(req.body.at) || Date.now(), id);
    if (hidden) db.prepare("UPDATE news SET hidden = 1 WHERE id = ?").run(id);
    res.json({ok: true});
  });
  app.post("/api/news/refresh", (_req, res) => { fetchAll(); res.json({ok: true}); });
  return {fetchAll};
}
