// YouTube shorts for the feed: search per syllabus topic, your approval, weekly refresh.
//
// - The API key is read from feed/.env (YOUTUBE_API_KEY=...) on each call, so adding it needs no
//   restart. It's only ever sent to Google's API, never to the phone or the page, and never logged.
// - Searches use syllabus terms only (data/yt_queries.json), nothing about you.
// - Only links and metadata are stored (id, title, channel, length, shape, thumbnail URL). Videos are
//   never downloaded; the app plays them in YouTube's own embedded player.
// - YouTube's rule: stored API data is refreshed or deleted within 30 days. Every stored row is
//   re-checked weekly (videos.list, 1 unit per 50 videos); deleted, private or no-longer-embeddable
//   videos lose their details and leave the feed.
import fs from "node:fs";
import path from "node:path";

const API = "https://www.googleapis.com/youtube/v3/";
const DAILY = 10000; // the default daily quota
const WEEK = 7 * 24 * 3600 * 1000;
const MAX_SECS = 240; // videoDuration=short means under 4 minutes
const KEEP = 20; // candidates kept per topic, best first

// your own channel ("my channel"): your lecture Shorts are uploaded there and already linked in the app,
// so YouTube searches for other people's shorts never add them
const OWN_CHANNELS = new Set(["YOUR_CHANNEL_ID"]);

export function setupYoutube(app, db, {FEED, DATA, syl, onFound = () => {}, getAi = () => null}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS yt (
      vid TEXT PRIMARY KEY,         -- YouTube video id
      topic TEXT NOT NULL,          -- topic it's filed under (suggested, or the one you chose)
      searched TEXT,                -- topic whose search found it
      status TEXT NOT NULL,         -- 'new' (to review) | 'ok' (in the feed) | 'no' (rejected) | 'gone' (removed from YouTube)
      title TEXT, channel TEXT, channel_id TEXT,
      secs INTEGER, w INTEGER, h INTEGER, thumb TEXT,
      score REAL,
      found_at INTEGER, checked_at INTEGER, decided_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS yt_quota (day TEXT PRIMARY KEY, units INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS yt_search (topic TEXT PRIMARY KEY, at INTEGER NOT NULL, found INTEGER NOT NULL, added INTEGER NOT NULL);
  `);
  // quality signals (added after the first version; ALTER is a no-op error when the column exists)
  // lang: spoken language guessed from the metadata; ai_*: what the AI check found (server/ai.mjs);
  // ai_bonus is added to score for ranking; decided_by is 'ai' when the AI approved or rejected it
  for (const col of ["views INTEGER", "likes INTEGER", "published INTEGER", "hd INTEGER", "flags TEXT", "lang TEXT",
    "ai_topic TEXT", "ai_conf REAL", "ai_teaches INTEGER", "ai_style TEXT", "ai_lang TEXT", "ai_clarity INTEGER", "ai_summary TEXT",
    "ai_problems TEXT", "ai_at INTEGER", "ai_error TEXT", "ai_bonus REAL DEFAULT 0", "decided_by TEXT",
    "kind TEXT DEFAULT 'topic'", "review_seen_at INTEGER", "taste TEXT", "taste_bonus REAL DEFAULT 0", "ai_said TEXT", "ai_mcq TEXT"]) { // kind: 'topic' (found by a topic search) or 'spicy' (games, AI, viral, mega-projects)
    try { db.exec(`ALTER TABLE yt ADD COLUMN ${col}`); } catch {}
  }

  const apiKey = () => {
    try {
      const m = fs.readFileSync(path.join(FEED, ".env"), "utf8").match(/^\s*YOUTUBE_API_KEY\s*=\s*(.+?)\s*$/m);
      if (m) return m[1].replace(/^["']|["']$/g, "") || null;
    } catch {}
    return process.env.YOUTUBE_API_KEY || null;
  };
  // the quota resets at midnight Pacific time
  const day = () => new Intl.DateTimeFormat("en-CA", {timeZone: "America/Los_Angeles"}).format(new Date());
  const used = () => db.prepare("SELECT units FROM yt_quota WHERE day = ?").get(day())?.units || 0;
  const spend = (n) => db.prepare("INSERT INTO yt_quota (day, units) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET units = units + excluded.units").run(day(), n);

  class ApiError extends Error {
    constructor(status, code, message) { super(message); this.status = status; this.code = code; }
  }
  async function call(endpoint, params, cost) {
    const key = apiKey();
    if (!key) throw new ApiError(400, "no-key", "No YouTube API key yet: add it to feed/.env on the Mac.");
    if (used() + cost > DAILY) throw new ApiError(429, "quota", "Today's YouTube quota is used up. It resets at midnight Pacific time.");
    const url = new URL(endpoint, API);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
    url.searchParams.set("key", key);
    spend(cost);
    let r;
    try {
      r = await fetch(url, {headers: {accept: "application/json"}});
    } catch {
      throw new ApiError(502, "network", "Couldn't reach YouTube. Is the Mac online?");
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const reason = j?.error?.errors?.[0]?.reason || j?.error?.status || `http ${r.status}`;
      const msg =
        reason === "quotaExceeded" ? "Today's YouTube quota is used up. It resets at midnight Pacific time." :
        /keyInvalid|API_KEY_INVALID|badRequest/i.test(reason) || /api key/i.test(j?.error?.message || "") ? "YouTube didn't accept the API key. Check it in feed/.env." :
        /accessNotConfigured|SERVICE_DISABLED|forbidden/i.test(reason) ? "The key works, but YouTube Data API v3 isn't enabled for its project." :
        `YouTube said: ${reason}`;
      throw new ApiError(r.status === 403 && reason === "quotaExceeded" ? 429 : 502, reason, msg);
    }
    return j;
  }

  // topics and queries
  const topicsOf = () => syl.syllabus().topics;
  const queries = () => syl.queries();
  const norm = (s) => ` ${String(s || "").toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9'+/.]+/g, " ").trim()} `;
  const has = (text, w) => text.includes(` ${norm(w).trim()} `);
  function match(q, title, rest) {
    let s = 0;
    for (const w of q?.k || []) s += has(title, w) ? 3 : has(rest, w) ? 1 : 0;
    return s;
  }
  const secsOf = (iso) => {
    const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || "");
    return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : null;
  };
  const bestThumb = (t) => (t?.high || t?.medium || t?.default)?.url || null;
  const shape = (player) => {
    const w = Number(player?.embedWidth), h = Number(player?.embedHeight);
    return w > 0 && h > 0 ? [w, h] : [9, 16];
  };

  // videos.list for up to 50 ids → map of id → details (missing = deleted or private)
  async function details(ids) {
    const out = new Map();
    for (let i = 0; i < ids.length; i += 50) {
      const j = await call("videos", {part: "snippet,contentDetails,status,statistics,player", id: ids.slice(i, i + 50).join(","), maxHeight: 640, maxResults: 50}, 1);
      for (const v of j.items || []) out.set(v.id, v);
    }
    return out;
  }
  const usable = (v) => v && v.status?.embeddable && v.status?.privacyStatus === "public" && v.status?.uploadStatus === "processed";

  // ---------- quality ----------
  // Each candidate is judged on what the API tells us. Hard filters drop the weak ones; the score ranks
  // the rest: relevance first, then views, likes, trending, 3D / animation, technology, HD and captions.
  const MIN_VIEWS = 1000;
  const MIN_SECS = 10;
  const ANIM = ["3d", "3d animation", "animation", "animated", "simulation", "visualization", "visualisation", "cgi", "render", "rendering", "3d model"];
  const TECH = ["technology", "construction technology", "modern", "innovative", "innovation", "advanced", "engineering marvel", "time lapse", "timelapse", "how it works", "explained"];
  // off-syllabus subjects that share words with ours (finance, school boards, accounting)
  const OFF = ["debenture", "debentures", "housing society", "housing societies", "society maintenance", "share market", "stock market", "mutual fund", "class 11", "class 12",
    "cbse", "commerce", "ca final", "ca inter", "accountancy", "tally", "trading", "crypto", "insurance policy"];
  const DAY = 24 * 3600 * 1000;
  // languages you can follow (yt_queries.json "_languages"); titles in other Indian or foreign scripts are left out
  const OTHER_SCRIPT = /[\u0400-\u04FF\u0600-\u06FF\u0980-\u0A7F\u0B00-\u0DFF\u0E00-\u0FFF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/;
  const langOk = (v, qs) => {
    const allowed = Array.isArray(qs._languages) ? qs._languages : ["en", "hi", "gu"];
    if (OTHER_SCRIPT.test(v.snippet?.title || "")) return false;
    const lang = (v.snippet?.defaultAudioLanguage || v.snippet?.defaultLanguage || "").toLowerCase().split("-")[0];
    return !lang || lang === "zxx" || allowed.includes(lang);
  };

  // Spoken language: YouTube's audio language if the uploader set it, else a guess from the title's script
  // and common Hindi words written in English letters. "" = can't tell (usually English).
  const HINGLISH = /\b(kya|kaise|kaisa|kaisi|hai|hain|hota|hoti|hote|mein|karen|kare|karte|kyu|kyun|kyon|aur|sirf|bhai|samjho|samjhe|jaane|jaaniye|janiye|wala|wali|kitna|kitne|nahi|banaye|banta|lagta|lagti|ko|se)\b/gi;
  const langOf = (v) => {
    const a = (v.snippet?.defaultAudioLanguage || v.snippet?.defaultLanguage || "").toLowerCase().split("-")[0];
    if (a && a !== "zxx") return a;
    const t = `${v.snippet?.title || ""} ${(v.snippet?.description || "").slice(0, 300)}`;
    if (/[\u0900-\u097F]/.test(t)) return "hi";
    if (/[\u0A80-\u0AFF]/.test(t)) return "gu";
    return (v.snippet?.title || "").match(HINGLISH)?.length >= 2 ? "hi" : "";
  };

  function assess(v, searchedId, unitTopics, qs, chan, now = Date.now()) {
    const secs = secsOf(v.contentDetails?.duration);
    const title = norm(v.snippet?.title);
    const tags = norm((v.snippet?.tags || []).join(" "));
    const rest = norm(`${v.snippet?.description || ""} ${(v.snippet?.tags || []).join(" ")}`);
    const views = Number(v.statistics?.viewCount) || 0;
    const likes = v.statistics?.likeCount != null ? Number(v.statistics.likeCount) : null;
    const published = Date.parse(v.snippet?.publishedAt || "") || null;
    const why = [];
    // hard filters
    if (!usable(v)) return {keep: false, reason: "not playable here"};
    if (!secs || secs > MAX_SECS) return {keep: false, reason: "too long"};
    if (secs < MIN_SECS) return {keep: false, reason: "too short to explain anything"};
    if (views < MIN_VIEWS) return {keep: false, reason: "under 1,000 views"};
    if (OFF.some((w) => has(title, w) || has(tags, w))) return {keep: false, reason: "off-syllabus subject"};
    if (!langOk(v, qs)) return {keep: false, reason: "in a language not on your list"};
    // relevance: the searched topic's words, in the title (or at least the tags)
    const kw = qs[searchedId]?.k || [];
    const titleHit = kw.some((w) => has(title, w));
    const tagHit = kw.some((w) => has(tags, w));
    let topic = searchedId, rel = match(qs[searchedId], title, rest);
    if (!titleHit) {
      for (const u of unitTopics) {
        const s = match(qs[u.id], title, rest);
        if (s >= 3 && s > rel + 1 && (qs[u.id]?.k || []).some((w) => has(title, w))) { topic = u.id; rel = s; }
      }
    }
    // named only in the description: kept as "unsure" for the AI check to settle (it watches the video)
    const unsure = topic === searchedId && !titleHit && !tagHit;
    // nothing anywhere names the topic: dropped, unless it's popular (the AI check watches it and decides)
    if (unsure && rel < 1 && views < UNSURE_VIEWS) return {keep: false, reason: "doesn't name the topic"};
    const lang = langOf(v);
    // quality signals
    const ageDays = published ? Math.max(1, (now - published) / DAY) : 3650;
    const perDay = views / ageDays;
    const likeRate = likes != null && views ? likes / views : null;
    const anim = ANIM.some((w) => has(title, w)) ? 2 : ANIM.some((w) => has(rest, w)) ? 1 : 0;
    const tech = TECH.some((w) => has(title, w) || has(tags, w)) ? 1 : 0;
    let score = Math.min(rel, 9) * 1.0;
    score += Math.log10(1 + views) * 0.8; // 10k views → 3.2, 1M → 4.8
    if (likeRate != null) score += likeRate >= 0.04 ? 1 : likeRate >= 0.02 ? 0.5 : likeRate < 0.005 ? -0.5 : 0;
    score += Math.min(1.5, Math.log10(1 + perDay) * 0.5); // trending: views per day since upload
    if (ageDays < 365) score += 0.5;
    score += anim + tech * 0.5;
    if (v.contentDetails?.definition === "hd") score += 0.3;
    if (v.contentDetails?.caption === "true") score += 0.3;
    if (secs >= 15 && secs <= 90) score += 0.5;
    // English first (most of the best explainers are in English); Hindi and Gujarati are kept, just ranked a little lower
    score += lang === "en" ? 1 : lang === "" ? 0.7 : 0;
    if (unsure) score -= 1.5;
    const c = chan.get(v.snippet?.channelId);
    score += Math.max(-4, Math.min(4, 2 * ((c?.ok || 0) - (c?.no || 0))));
    if (anim) why.push("3D / animated");
    if (perDay >= 500) why.push("trending");
    if (lang === "en" || lang === "") why.push("English");
    const [w, h] = shape(v.player);
    return {
      keep: true, topic, unsure, score: Math.round(score * 10) / 10, flags: why.join(", "),
      title: v.snippet?.title || "", channel: v.snippet?.channelTitle || "", channel_id: v.snippet?.channelId || "",
      secs, w, h, thumb: bestThumb(v.snippet?.thumbnails), views, likes, published, hd: v.contentDetails?.definition === "hd" ? 1 : 0, lang,
    };
  }
  // a short this popular that doesn't name the topic is still worth the AI check: many good explainers have a catchy
  // title ("This is why buildings don't fall") and only show the topic
  const UNSURE_VIEWS = 2e5;
  // spicy finds: no topic words needed (the AI check decides the link to the syllabus); popular and watchable
  const SPICY_MIN_VIEWS = 10000;
  function spicyAssess(v, chan, qs, now = Date.now()) {
    const secs = secsOf(v.contentDetails?.duration);
    const title = norm(v.snippet?.title);
    const tags = norm((v.snippet?.tags || []).join(" "));
    const views = Number(v.statistics?.viewCount) || 0;
    const likes = v.statistics?.likeCount != null ? Number(v.statistics.likeCount) : null;
    const published = Date.parse(v.snippet?.publishedAt || "") || null;
    if (!usable(v)) return {keep: false, reason: "not playable here"};
    if (!secs || secs > MAX_SECS || secs < MIN_SECS) return {keep: false, reason: "wrong length"};
    if (views < SPICY_MIN_VIEWS) return {keep: false, reason: "under 10,000 views"};
    if (OFF.some((w) => has(title, w) || has(tags, w))) return {keep: false, reason: "off-syllabus subject"};
    if (!langOk(v, qs)) return {keep: false, reason: "in a language not on your list"};
    const lang = langOf(v);
    const ageDays = published ? Math.max(1, (now - published) / DAY) : 3650;
    const perDay = views / ageDays;
    const anim = ANIM.some((w) => has(title, w)) ? 2 : ANIM.some((w) => has(norm(v.snippet?.description), w)) ? 1 : 0;
    let score = Math.log10(1 + views) * 0.8 + Math.min(2, Math.log10(1 + perDay) * 0.6) + anim + (lang === "en" ? 1 : lang === "" ? 0.7 : 0);
    if (ageDays < 365) score += 1; // what's happening now
    const c = chan.get(v.snippet?.channelId);
    score += Math.max(-4, Math.min(4, 2 * ((c?.ok || 0) - (c?.no || 0))));
    const why = ["spicy"];
    if (anim) why.push("3D / animated");
    if (perDay >= 500) why.push("trending");
    if (lang === "en" || lang === "") why.push("English");
    const [w, h] = shape(v.player);
    return {
      keep: true, score: Math.round(score * 10) / 10, flags: why.join(", "),
      title: v.snippet?.title || "", channel: v.snippet?.channelTitle || "", channel_id: v.snippet?.channelId || "",
      secs, w, h, thumb: bestThumb(v.snippet?.thumbnails), views, likes, published, hd: v.contentDetails?.definition === "hd" ? 1 : 0, lang,
    };
  }
  const SPICY_KEEP = 8;
  async function searchSpicy(id) {
    const qs = queries();
    const sp = (qs._spicy || []).find((x) => x.id === id);
    if (!sp) throw new ApiError(400, "topic", "Unknown spicy search");
    const [, subj, unit] = /^(drcs|ppv)(\d)$/.exec(sp.unit || "") || [];
    const home = topicsOf().filter((t) => t.subject === subj && t.unit === Number(unit)).sort((a, b) => a.order - b.order)[0];
    if (!home) throw new ApiError(400, "topic", "Spicy search has no unit");
    const base = {part: "snippet", type: "video", videoDuration: "short", videoEmbeddable: "true", videoSyndicated: "true",
      maxResults: 25, relevanceLanguage: "en", safeSearch: "moderate"};
    const a = await call("search", {...base, q: sp.q, order: "viewCount"}, 100);
    const ids = [...new Set((a.items || []).map((x) => x.id?.videoId).filter(Boolean))];
    const known = new Set(db.prepare(`SELECT vid FROM yt WHERE vid IN (${ids.map(() => "?").join(",") || "''"})`).all(...ids).map((r) => r.vid));
    const fresh = ids.filter((x) => !known.has(x));
    const info = fresh.length ? await details(fresh) : new Map();
    const chan = channels();
    const now = Date.now();
    const cands = fresh.map((x) => ({vid: x, ...(info.get(x) ? spicyAssess(info.get(x), chan, qs, now) : {keep: false})})).filter((c) => c.keep)
      .sort((x, y) => y.score - x.score).slice(0, SPICY_KEEP);
    const ins = db.prepare(`INSERT OR IGNORE INTO yt (vid, topic, searched, status, title, channel, channel_id, secs, w, h, thumb, score,
      views, likes, published, hd, flags, lang, kind, found_at, checked_at) VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'spicy', ?, ?)`);
    for (const c of cands) { if (OWN_CHANNELS.has(c.channel_id)) continue; ins.run(c.vid, home.id, id, c.title, c.channel, c.channel_id, c.secs, c.w, c.h, c.thumb, c.score,
      c.views, c.likes, c.published, c.hd, c.flags, c.lang, now, now); }
    db.prepare("INSERT OR REPLACE INTO yt_search (topic, at, found, added) VALUES (?, ?, ?, ?)").run(id, now, ids.length, cands.length);
    if (cands.length) onFound();
    return {found: ids.length, known: known.size, added: cands.length};
  }

  const channels = () => new Map(db.prepare("SELECT channel_id, SUM(status = 'ok') AS ok, SUM(status = 'no') AS no FROM yt GROUP BY channel_id").all().map((r) => [r.channel_id, r]));

  // ---------- search one topic ----------
  // Three searches: the topic as written (most relevant), the most-viewed 3D / animated explainers on it, and
  // "how it works" stories in the style of the reference shorts (e.g. "How Ancient Engineers Built Anji Bridge").
  async function search(topicId) {
    const topics = topicsOf();
    const t = topics.find((x) => x.id === topicId);
    if (!t) throw new ApiError(400, "topic", "Unknown topic");
    const qs = queries();
    const q = qs[topicId]?.q || t.name;
    const base = {part: "snippet", type: "video", videoDuration: "short", videoEmbeddable: "true", videoSyndicated: "true",
      maxResults: 25, relevanceLanguage: "en", safeSearch: "moderate"};
    const a = await call("search", {...base, q}, 100);
    const b = await call("search", {...base, q: `${q} 3D animation`, order: "viewCount"}, 100);
    const c = await call("search", {...base, q: qs[topicId]?.how || `how ${t.name.replace(/\(.*?\)/g, "").trim()} works 3D animation`}, 100);
    const ids = [...new Set([...(a.items || []), ...(b.items || []), ...(c.items || [])].map((x) => x.id?.videoId).filter(Boolean))];
    const known = new Set(db.prepare(`SELECT vid FROM yt WHERE vid IN (${ids.map(() => "?").join(",") || "''"})`).all(...ids).map((r) => r.vid));
    const fresh = ids.filter((id) => !known.has(id));
    const info = fresh.length ? await details(fresh) : new Map();
    const chan = channels();
    const unitTopics = topics.filter((x) => x.subject === t.subject && x.unit === t.unit);
    const now = Date.now();
    const cands = [];
    const dropped = {};
    for (const id of fresh) {
      const v = info.get(id);
      const r = v ? assess(v, t.id, unitTopics, qs, chan, now) : {keep: false, reason: "not playable here"};
      if (r.keep) cands.push({vid: id, ...r});
      else dropped[r.reason] = (dropped[r.reason] || 0) + 1;
    }
    cands.sort((x, y) => y.score - x.score);
    const have = db.prepare("SELECT COUNT(*) AS n FROM yt WHERE searched = ? AND status != 'gone'").get(t.id).n;
    const keep = cands.slice(0, Math.max(6, KEEP - have)); // a topic searched again still gets a few new ones
    const ins = db.prepare(`INSERT OR IGNORE INTO yt (vid, topic, searched, status, title, channel, channel_id, secs, w, h, thumb, score,
      views, likes, published, hd, flags, lang, found_at, checked_at) VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const c of keep) { if (OWN_CHANNELS.has(c.channel_id)) continue; ins.run(c.vid, c.topic, t.id, c.title, c.channel, c.channel_id, c.secs, c.w, c.h, c.thumb, c.score,
      c.views, c.likes, c.published, c.hd, c.flags, c.lang, now, now); }
    if (keep.length) onFound();
    db.prepare("INSERT OR REPLACE INTO yt_search (topic, at, found, added) VALUES (?, ?, ?, ?)").run(t.id, now, ids.length, keep.length);
    return {found: ids.length, known: known.size, added: keep.length, dropped};
  }

  // ---------- refresh: weekly, or now (force) ----------
  // Re-reads every stored short's details and stats, re-scores it, drops unreviewed ones that no longer
  // pass the quality bar, and marks removed / private / no-longer-embeddable ones as gone.
  let refreshing = false;
  async function refresh(force = false) {
    if (refreshing || !apiKey()) return null;
    refreshing = true;
    try {
      const rows = db.prepare("SELECT vid, status, topic, searched, ai_teaches, kind FROM yt WHERE status != 'gone' AND (? OR checked_at IS NULL OR checked_at < ?)")
        .all(force ? 1 : 0, Date.now() - WEEK);
      if (!rows.length) return {checked: 0, gone: 0, dropped: 0};
      const info = await details(rows.map((r) => r.vid));
      const now = Date.now();
      const topics = topicsOf();
      const qs = queries();
      const chan = channels();
      const upd = db.prepare(`UPDATE yt SET title = ?, channel = ?, channel_id = ?, secs = ?, w = ?, h = ?, thumb = ?, score = ?,
        views = ?, likes = ?, published = ?, hd = ?, flags = ?, lang = ?, checked_at = ? WHERE vid = ?`);
      const gone = db.prepare("UPDATE yt SET status = 'gone', title = NULL, channel = NULL, thumb = NULL, checked_at = ? WHERE vid = ?");
      const drop = db.prepare("DELETE FROM yt WHERE vid = ? AND status = 'new' AND decided_by IS NULL");
      let nGone = 0, nDrop = 0;
      for (const row of rows) {
        const v = info.get(row.vid);
        if (!usable(v)) { gone.run(now, row.vid); nGone++; continue; }
        const t = topics.find((x) => x.id === (row.searched || row.topic));
        const r = row.kind === "spicy" ? spicyAssess(v, chan, qs, now) : t ? assess(v, t.id, topics.filter((x) => x.subject === t.subject && x.unit === t.unit), qs, chan, now) : {keep: false};
        if (!r.keep && row.status === "new" && !row.ai_teaches) { drop.run(row.vid); nDrop++; continue; } // the AI's yes outweighs the word rules
        // approved or rejected ones keep your decision; only their details and score are updated
        const [w, h] = shape(v.player);
        upd.run(v.snippet?.title || "", v.snippet?.channelTitle || "", v.snippet?.channelId || "", secsOf(v.contentDetails?.duration), w, h,
          bestThumb(v.snippet?.thumbnails), r.keep ? r.score : 0, Number(v.statistics?.viewCount) || 0,
          v.statistics?.likeCount != null ? Number(v.statistics.likeCount) : null, Date.parse(v.snippet?.publishedAt || "") || null,
          v.contentDetails?.definition === "hd" ? 1 : 0, r.keep ? r.flags : "", r.keep ? r.lang : langOf(v), now, row.vid);
      }
      console.log(`YouTube refresh: ${rows.length} checked, ${nGone} gone, ${nDrop} unreviewed dropped`);
      return {checked: rows.length, gone: nGone, dropped: nDrop};
    } catch (err) {
      console.error(`YouTube refresh skipped: ${err.message}`);
      throw err;
    } finally {
      refreshing = false;
    }
  }
  setTimeout(() => refresh().catch(() => {}), 5000);
  setInterval(() => refresh().catch(() => {}), 6 * 3600 * 1000);

  // ---------- search queue ----------
  // Topics waiting to be searched. Worked through as far as today's quota allows; the rest carry on
  // automatically after the quota resets (checked every 30 minutes while the server runs).
  db.exec("CREATE TABLE IF NOT EXISTS yt_queue (topic TEXT PRIMARY KEY, added_at INTEGER NOT NULL)");
  const SEARCH_COST = 302; // three searches + the details call
  const CUSTOM_COST = 101; // one search from your likes + the details call
  let draining = false;
  async function drain() {
    if (draining || !apiKey()) return;
    draining = true;
    try {
      for (;;) {
        // cheapest first: re-read the good channels' uploads
        const target = used() + SCAN_COST <= DAILY ? scanTargets()[0] : null;
        if (target) {
          try {
            const r = await scanChannel(target.channel_id, target.channel);
            console.log(`YouTube channel scan ${target.channel}: ${r.added} new of ${r.found}`);
          } catch (err) {
            if (err.code === "quota" || err.code === "quotaExceeded") break;
            console.error(`YouTube channel scan ${target.channel}: ${err.message}`);
            db.prepare("INSERT OR REPLACE INTO yt_chan_scan (channel_id, channel, at, found, added) VALUES (?, ?, ?, 0, 0)").run(target.channel_id, target.channel, Date.now());
          }
          continue;
        }
        // then: searches you said yes to (from your likes, your taste) when the quota was used up
        const mine = db.prepare("SELECT key, data FROM yt_custom WHERE status = 'queued' ORDER BY at LIMIT 1").get();
        if (mine) {
          if (used() + CUSTOM_COST > DAILY) break;
          try {
            const sg = JSON.parse(mine.data);
            const r = sg.masala ? await searchMasala(sg) : sg.lecture ? await searchLecture(sg) : await searchCustom(sg);
            db.prepare("UPDATE yt_custom SET status = 'done', at = ?, added = ? WHERE key = ?").run(Date.now(), r.added, mine.key);
            console.log(`YouTube search (your yes) ${mine.key}: ${r.added} new to review`);
          } catch (err) {
            console.error(`YouTube queue paused: ${err.message}`);
            break;
          }
          continue;
        }
        // then the weekly spicy searches, then topics you liked, then the rest in the order queued
        const all = db.prepare("SELECT topic, added_at FROM yt_queue ORDER BY added_at").all();
        const likedTopics = new Set(db.prepare("SELECT DISTINCT y.topic FROM likes l JOIN yt y ON l.item = 'yt:' || y.vid WHERE l.value >= 1").all().map((r) => r.topic));
        const next = all.find((r) => r.added_at < 1000) || all.find((r) => likedTopics.has(r.topic)) || all[0];
        if (!next || used() + SEARCH_COST > DAILY) break;
        try {
          const r = next.topic.startsWith("s.") ? await searchSpicy(next.topic) : await search(next.topic);
          console.log(`YouTube search ${next.topic}: ${r.added} new to review`);
          autoApprove();
        } catch (err) {
          if (err.code !== "topic") { console.error(`YouTube queue paused: ${err.message}`); break; } // quota, network, key: try later
        }
        db.prepare("DELETE FROM yt_queue WHERE topic = ?").run(next.topic);
      }
    } finally {
      draining = false;
    }
  }
  // spicy searches again every week (what's trending changes), ahead of the topic searches
  const queueSpicy = () => {
    const last = db.prepare("SELECT MAX(at) AS at FROM yt_search WHERE topic LIKE 's.%'").get()?.at || 0;
    if (Date.now() - last < WEEK) return;
    const ins = db.prepare("INSERT OR IGNORE INTO yt_queue (topic, added_at) VALUES (?, ?)");
    (queries()._spicy || []).forEach((sp, i) => ins.run(sp.id, i)); // added_at near 0: first in line
  };
  setTimeout(() => { queueSpicy(); drain(); }, 8000);
  setInterval(queueSpicy, 6 * 3600 * 1000);
  setInterval(() => drain(), 30 * 60 * 1000);

  // ---------- endpoints ----------
  const fail = (res, err) => {
    if (!(err instanceof ApiError)) console.error(err);
    res.status(err.status || 500).json({ok: false, code: err.code || "error", error: err.message || "Something went wrong"});
  };

  app.get("/api/yt/status", (_req, res) => {
    const counts = Object.fromEntries(db.prepare("SELECT status, COUNT(*) AS n FROM yt GROUP BY status").all().map((r) => [r.status, r.n]));
    const searches = Object.fromEntries(db.prepare("SELECT topic, at, found, added FROM yt_search").all().map((r) => [r.topic, r]));
    const queue = db.prepare("SELECT topic FROM yt_queue ORDER BY added_at").all().map((r) => r.topic);
    res.json({key: !!apiKey(), used: used(), limit: DAILY, counts, searches, queue, searching: draining});
  });

  // queue topics for searching (in the order given); they run now as far as the quota allows, the rest later
  app.post("/api/yt/queue", (req, res) => {
    const known = new Set([...topicsOf().map((t) => t.id), ...(queries()._spicy || []).map((x) => x.id)]);
    const list = (Array.isArray(req.body?.topics) ? req.body.topics : []).filter((t) => known.has(t));
    const now = Date.now();
    const ins = db.prepare("INSERT OR IGNORE INTO yt_queue (topic, added_at) VALUES (?, ?)");
    list.forEach((t, i) => ins.run(t, now + i));
    drain();
    res.json({ok: true, queued: db.prepare("SELECT COUNT(*) AS n FROM yt_queue").get().n});
  });

  app.get("/api/yt/list", (_req, res) => {
    res.json({rows: withPop(db.prepare(`SELECT vid, topic, searched, status, title, channel, secs, w, h, thumb, ROUND(score + COALESCE(ai_bonus, 0) + COALESCE(taste_bonus, 0), 1) AS score,
      views, likes, published, hd, flags, lang, kind, taste, ai_topic, ai_conf, ai_teaches, ai_style, ai_lang, ai_clarity, ai_summary, ai_problems, ai_at, decided_by,
      channel_id, review_seen_at, decided_at, found_at
      FROM yt WHERE status != 'gone' ORDER BY score DESC`).all())});
  });

  // you swiped past a short on the Review tab without deciding: "seen, still to decide"
  app.post("/api/yt/seen", (req, res) => {
    const {vid, at} = req.body || {};
    if (typeof vid !== "string") return res.status(400).json({ok: false});
    db.prepare("UPDATE yt SET review_seen_at = COALESCE(review_seen_at, ?) WHERE vid = ?").run(Number(at) || Date.now(), vid);
    res.json({ok: true});
  });

  // ---------- your YouTube taste (data/taste.json): ranks shorts, and mixes syllabus topics with what you like ----------
  // The profile was read from your own YouTube (history, likes, home, subscriptions) and only this summary is kept.
  const TASTE = path.join(DATA, "taste.json");
  const taste = () => { try { return JSON.parse(fs.readFileSync(TASTE, "utf8")); } catch { return null; } };
  /** Which of your interests a short's title (or its channel) hits, and how much that lifts it. Never decides relevance. */
  function tasteOf(title, channel, tp) {
    if (!tp) return {bonus: 0, hits: []};
    const t = norm(title), hits = [];
    let bonus = 0;
    for (const it of tp.interests || []) {
      if (!it.on || !(it.words || []).some((w) => has(t, w))) continue;
      hits.push(it.label);
      bonus += it.weight || 0.5;
    }
    const ch = norm(channel).trim();
    if (ch && (tp.channels || []).some((c) => norm(c).trim() === ch)) { hits.push(`${channel}: a channel you watch`); bonus += 1.5; }
    return {bonus: Math.round(Math.min(3, bonus) * 10) / 10, hits};
  }
  function retaste() {
    const tp = taste();
    const up = db.prepare("UPDATE yt SET taste = ?, taste_bonus = ? WHERE vid = ?");
    for (const r of db.prepare("SELECT vid, title, channel FROM yt").all()) {
      const m = tasteOf(r.title, r.channel, tp);
      up.run(m.hits.join(" · ") || null, m.bonus, r.vid);
    }
  }
  retaste();

  // a syllabus search in your style: kept only when the title or tags name the topic (the same check as topic searches)
  async function searchMasala(m) {
    if (used() + CUSTOM_COST > DAILY) throw new ApiError(429, "quota", "Today's YouTube searches are used up; they run after 1:30 pm (India).");
    const topics = topicsOf();
    const t = topics.find((x) => x.id === m.topic);
    if (!t) return {found: 0, added: 0};
    const qs = queries();
    const a = await call("search", {part: "snippet", type: "video", videoDuration: "short", videoEmbeddable: "true", videoSyndicated: "true",
      maxResults: 25, relevanceLanguage: "en", safeSearch: "moderate", q: m.q, order: "relevance"}, 100);
    const ids = [...new Set((a.items || []).map((x) => x.id?.videoId).filter(Boolean))];
    const known = new Set(db.prepare(`SELECT vid FROM yt WHERE vid IN (${ids.map(() => "?").join(",") || "''"})`).all(...ids).map((r) => r.vid));
    const fresh = ids.filter((x) => !known.has(x));
    const info = fresh.length ? await details(fresh) : new Map();
    const chan = channels();
    const unitTopics = topics.filter((x) => x.subject === t.subject && x.unit === t.unit);
    const tp = taste();
    const hook = (tp?.interests || []).find((x) => x.id === m.hook);
    const now = Date.now();
    const cands = [];
    for (const id of fresh) {
      const v = info.get(id);
      const r = v ? assess(v, t.id, unitTopics, qs, chan, now) : {keep: false};
      // the topic named in the title or tags; a popular short that doesn't name it (good explainers often don't) is
      // kept for the AI check, which watches it and files it under the topic it really teaches, or rejects it
      if (!r.keep || (r.unsure && r.views < UNSURE_VIEWS)) continue;
      if (r.unsure) r.flags = [r.flags, "topic not in the title: the AI check decides"].filter(Boolean).join(", ");
      const ts = tasteOf(r.title, r.channel, tp);
      cands.push({vid: id, ...r, ts});
    }
    cands.sort((x, y) => y.score + y.ts.bonus - (x.score + x.ts.bonus));
    const keep = cands.slice(0, 8);
    const ins = db.prepare(`INSERT OR IGNORE INTO yt (vid, topic, searched, status, title, channel, channel_id, secs, w, h, thumb, score,
      views, likes, published, hd, flags, lang, kind, found_at, checked_at, taste, taste_bonus)
      VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'topic', ?, ?, ?, ?)`);
    for (const c of keep) { if (OWN_CHANNELS.has(c.channel_id)) continue; ins.run(c.vid, c.topic, t.id, c.title, c.channel, c.channel_id, c.secs, c.w, c.h, c.thumb, c.score + 0.5,
      c.views, c.likes, c.published, c.hd, [`your taste: ${hook?.label || m.hook}`, c.flags].filter(Boolean).join(", "), c.lang, now, now,
      [...new Set([hook?.label, ...c.ts.hits].filter(Boolean))].join(" · "), c.ts.bonus); }
    if (keep.length) onFound();
    return {found: ids.length, added: keep.length};
  }
  const masalaKey = (m) => `m:${m.topic}:${m.q}`;
  app.get("/api/taste", (_req, res) => {
    const tp = taste();
    if (!tp) return res.json({ok: false});
    const st = new Map(db.prepare("SELECT key, status, added FROM yt_custom WHERE key LIKE 'm:%'").all().map((r) => [r.key, r]));
    const on = new Set((tp.interests || []).filter((x) => x.on).map((x) => x.id));
    const masala = (tp.masala || []).map((m) => ({...m, key: masalaKey(m), on: on.has(m.hook), status: st.get(masalaKey(m))?.status || null, added: st.get(masalaKey(m))?.added ?? null}));
    const matched = db.prepare("SELECT COUNT(*) AS n FROM yt WHERE taste IS NOT NULL AND status != 'gone'").get().n;
    res.json({ok: true, ...tp, masala, matched, cost: CUSTOM_COST, left: Math.max(0, Math.floor((DAILY - used()) / CUSTOM_COST))});
  });
  // turn an interest on or off: re-ranks every short, and its searches are skipped while it's off
  app.post("/api/taste/interest", (req, res) => {
    const tp = taste();
    const it = tp?.interests?.find((x) => x.id === req.body?.id);
    if (!it) return res.status(400).json({ok: false});
    it.on = !!req.body.on;
    fs.writeFileSync(TASTE, JSON.stringify(tp, null, 2));
    retaste();
    onFound();
    res.json({ok: true});
  });
  // queue the syllabus × taste searches (they run first in the queue: now if the quota allows, else after the reset)
  app.post("/api/taste/run", (_req, res) => {
    const tp = taste();
    if (!tp) return res.status(400).json({ok: false});
    const on = new Set((tp.interests || []).filter((x) => x.on).map((x) => x.id));
    const done = new Set(db.prepare("SELECT key FROM yt_custom WHERE key LIKE 'm:%'").all().map((r) => r.key));
    const ins = db.prepare("INSERT OR REPLACE INTO yt_custom (key, label, status, at, added, data) VALUES (?, ?, 'queued', ?, 0, ?)");
    let n = 0;
    (tp.masala || []).forEach((m, i) => {
      if (!on.has(m.hook) || done.has(masalaKey(m))) return;
      ins.run(masalaKey(m), m.q, Date.now() + i, JSON.stringify({...m, masala: true}));
      n++;
    });
    drain();
    res.json({ok: true, queued: n, left: Math.max(0, Math.floor((DAILY - used()) / CUSTOM_COST))});
  });

  // ---------- 1M+ views: no review needed ----------
  // A short with a million views skips your review once the AI check (which watches it) confirms it teaches its
  // syllabus topic. A view count alone isn't enough: a keyword like "filling" also finds a dental video. 1M+ shorts
  // go to the front of the AI check queue (server/ai.mjs), so this happens within hours of finding them.
  const AUTO_VIEWS = 1e6;
  function autoApprove() {
    const n = db.prepare(`UPDATE yt SET status = 'ok', topic = COALESCE(ai_topic, topic), decided_at = ?, decided_by = 'views'
      WHERE status = 'new' AND decided_by IS NULL AND views >= ? AND ai_teaches = 1 AND ai_conf >= 0.5
      AND COALESCE(ai_style, '') != 'paper_solving' AND COALESCE(ai_lang, 'en') IN ('en', 'hi', 'en_hi_mixed', 'gu', 'none')`).run(Date.now(), AUTO_VIEWS).changes;
    if (n) { console.log(`Approved ${n} shorts with 1M+ views (no review needed)`); onFound(); }
    return n;
  }
  // the first version approved on views alone: those not yet confirmed by the AI check go back to waiting for it
  db.prepare("UPDATE yt SET status = 'new', decided_by = NULL, decided_at = NULL WHERE decided_by = 'views' AND (ai_at IS NULL OR ai_teaches = 0)").run();
  setTimeout(autoApprove, 3000);
  setInterval(autoApprove, 5 * 60 * 1000);

  // ---------- channel scans: a good channel's latest uploads (about 10 units, against 100–300 for a search) ----------
  // Channels you approved two or more shorts from (or liked one from) are read every two weeks. A video is kept only
  // when its title names a syllabus topic (the topic search rule, checked against every topic).
  db.exec("CREATE TABLE IF NOT EXISTS yt_chan_scan (channel_id TEXT PRIMARY KEY, channel TEXT, at INTEGER NOT NULL, found INTEGER, added INTEGER)");
  const SCAN_COST = 10;
  const SCAN_EVERY = 14 * DAY;
  function scanTargets() {
    const liked = new Set(db.prepare("SELECT DISTINCT y.channel_id FROM likes l JOIN yt y ON l.item = 'yt:' || y.vid WHERE l.value >= 1").all().map((r) => r.channel_id));
    const last = new Map(db.prepare("SELECT channel_id, at FROM yt_chan_scan").all().map((r) => [r.channel_id, r.at]));
    return db.prepare(`SELECT channel_id, channel, SUM(status = 'ok') AS ok, SUM(status = 'no') AS no FROM yt
      WHERE channel_id IS NOT NULL AND channel_id != '' GROUP BY channel_id`).all()
      .filter((r) => (r.ok >= 2 || (r.ok >= 1 && liked.has(r.channel_id))) && r.ok > r.no && Date.now() - (last.get(r.channel_id) || 0) > SCAN_EVERY)
      .sort((a, b) => Number(liked.has(b.channel_id)) - Number(liked.has(a.channel_id)) || b.ok - a.ok);
  }
  async function scanChannel(cid, name) {
    let ids = [], page = "";
    for (let i = 0; i < 4; i++) { // the latest 200 uploads
      const j = await call("playlistItems", {part: "contentDetails", playlistId: `UU${cid.slice(2)}`, maxResults: 50, ...(page ? {pageToken: page} : {})}, 1);
      ids.push(...(j.items || []).map((x) => x.contentDetails?.videoId).filter(Boolean));
      page = j.nextPageToken;
      if (!page) break;
    }
    ids = [...new Set(ids)];
    const known = new Set(db.prepare(`SELECT vid FROM yt WHERE vid IN (${ids.map(() => "?").join(",") || "''"})`).all(...ids).map((r) => r.vid));
    const fresh = ids.filter((x) => !known.has(x));
    const info = fresh.length ? await details(fresh) : new Map();
    const topics = topicsOf(), qs = queries(), chan = channels(), tp = taste(), now = Date.now();
    const cands = [];
    for (const id of fresh) {
      const v = info.get(id);
      if (!v) continue;
      const title = norm(v.snippet?.title);
      let best = null;
      for (const t of topics) {
        if (!(qs[t.id]?.k || []).some((w) => has(title, w))) continue;
        const r = assess(v, t.id, topics.filter((x) => x.subject === t.subject && x.unit === t.unit), qs, chan, now);
        if (r.keep && !r.unsure && (!best || r.score > best.score)) best = r;
      }
      if (best) cands.push({vid: id, ...best, ts: tasteOf(best.title, best.channel, tp)});
    }
    cands.sort((x, y) => y.score + y.ts.bonus - (x.score + x.ts.bonus));
    const keep = cands.slice(0, 15);
    const ins = db.prepare(`INSERT OR IGNORE INTO yt (vid, topic, searched, status, title, channel, channel_id, secs, w, h, thumb, score,
      views, likes, published, hd, flags, lang, kind, found_at, checked_at, taste, taste_bonus)
      VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'topic', ?, ?, ?, ?)`);
    for (const c of keep) { if (OWN_CHANNELS.has(c.channel_id)) continue; ins.run(c.vid, c.topic, c.topic, c.title, c.channel, c.channel_id, c.secs, c.w, c.h, c.thumb, c.score,
      c.views, c.likes, c.published, c.hd, [`from ${name}`, c.flags].filter(Boolean).join(", "), c.lang, now, now, c.ts.hits.join(" · ") || null, c.ts.bonus); }
    db.prepare("INSERT OR REPLACE INTO yt_chan_scan (channel_id, channel, at, found, added) VALUES (?, ?, ?, ?, ?)").run(cid, name, now, ids.length, keep.length);
    if (keep.length) { onFound(); autoApprove(); }
    return {found: ids.length, added: keep.length};
  }

  // ---------- comments: the top comments of a short, as YouTube ranks them (1 unit; kept a week) ----------
  db.exec(`CREATE TABLE IF NOT EXISTS yt_comments (vid TEXT PRIMARY KEY, at INTEGER NOT NULL, data TEXT NOT NULL)`);
  const COMMENTS_TTL = 7 * 24 * 3600 * 1000;
  app.get("/api/yt/comments/:vid", async (req, res) => {
    const vid = String(req.params.vid || "");
    if (!/^[\w-]{6,20}$/.test(vid)) return res.status(400).json({ok: false, error: "bad id"});
    const row = db.prepare("SELECT at, data FROM yt_comments WHERE vid = ?").get(vid);
    if (row && Date.now() - row.at < COMMENTS_TTL) return res.json({ok: true, at: row.at, ...JSON.parse(row.data)});
    try {
      const j = await call("commentThreads", {part: "snippet", videoId: vid, order: "relevance", maxResults: 25, textFormat: "plainText"}, 1);
      const list = (j.items || []).map((it) => {
        const c = it.snippet?.topLevelComment?.snippet || {};
        return {author: c.authorDisplayName || "", avatar: c.authorProfileImageUrl || null, text: c.textOriginal || c.textDisplay || "",
          likes: c.likeCount || 0, at: Date.parse(c.publishedAt) || null, replies: it.snippet?.totalReplyCount || 0};
      });
      const data = {list, off: false};
      db.prepare("INSERT INTO yt_comments (vid, at, data) VALUES (?, ?, ?) ON CONFLICT (vid) DO UPDATE SET at = excluded.at, data = excluded.data")
        .run(vid, Date.now(), JSON.stringify(data));
      res.json({ok: true, at: Date.now(), ...data});
    } catch (err) {
      if (err.code === "commentsDisabled") {
        const data = {list: [], off: true};
        db.prepare("INSERT OR REPLACE INTO yt_comments (vid, at, data) VALUES (?, ?, ?)").run(vid, Date.now(), JSON.stringify(data));
        return res.json({ok: true, at: Date.now(), ...data});
      }
      if (row) return res.json({ok: true, at: row.at, stale: true, ...JSON.parse(row.data)}); // older copy beats nothing
      if (!(err instanceof ApiError)) console.error(err);
      res.json({ok: false, code: err.code || "error", error: err.message || "Couldn't load comments"}); // 200, so the phone doesn't think the Mac is gone
    }
  });

  // ---------- more like what you liked: suggested searches, run only when you say yes ----------
  db.exec(`CREATE TABLE IF NOT EXISTS yt_custom (key TEXT PRIMARY KEY, label TEXT, status TEXT NOT NULL, at INTEGER NOT NULL, added INTEGER)`);
  try { db.exec("ALTER TABLE yt_custom ADD COLUMN data TEXT"); } catch { /* already there */ }
  let aiIdeas = {at: 0, sig: "", list: []};
  async function suggestions() {
    const liked = db.prepare(`SELECT y.vid, y.title, y.channel, y.channel_id, y.topic, y.kind, l.value FROM likes l JOIN yt y ON l.item = 'yt:' || y.vid
      WHERE l.value >= 1 ORDER BY l.value DESC, l.at DESC LIMIT 40`).all();
    const done = new Set(db.prepare("SELECT key FROM yt_custom").all().map((r) => r.key));
    const out = [];
    // channels you liked: their most-viewed shorts
    const byChan = new Map();
    for (const r of liked) {
      if (!r.channel_id) continue;
      const c = byChan.get(r.channel_id) || {channel: r.channel, n: 0, score: 0, topics: new Map(), kind: r.kind};
      c.n++; c.score += r.value;
      c.topics.set(r.topic, (c.topics.get(r.topic) || 0) + r.value);
      byChan.set(r.channel_id, c);
    }
    for (const [id, c] of [...byChan].sort((a, b) => b[1].score - a[1].score)) {
      const key = `ch:${id}`;
      if (done.has(key)) continue;
      const topic = [...c.topics].sort((a, b) => b[1] - a[1])[0][0];
      out.push({key, kind: "channel", label: `More shorts from ${c.channel}`, why: `You liked ${c.n} of theirs`, channelId: id, topic, spicy: c.kind === "spicy"});
    }
    // the AI's ideas, from the titles you liked (made again when your likes change, at most every 6 hours)
    const sig = liked.map((r) => r.vid).join(",");
    const ai = getAi();
    if (liked.length >= 2 && ai?.hasKey() && sig !== aiIdeas.sig && Date.now() - aiIdeas.at > 6 * 3600e3) {
      aiIdeas = {...aiIdeas, at: Date.now(), sig};
      try {
        const topics = topicsOf().map((t) => `${t.id}: ${t.name}`).join("\n");
        const j = await ai.generate({
          contents: [{parts: [{text: `A civil engineering student liked these YouTube shorts:\n${liked.slice(0, 15).map((r) => `- ${r.title} (${r.channel})`).join("\n")}

Suggest up to 5 new YouTube searches that would find MORE shorts they'd like: same style and feel, still about their syllabus.
Syllabus topics (id: name):\n${topics}
For each give q (the search words, under 8 words), topic (the topic id it fits), why (under 10 words: what you noticed they like).`}]}],
          generationConfig: {responseMimeType: "application/json", temperature: 0.5, responseSchema: {type: "ARRAY", items: {type: "OBJECT",
            properties: {q: {type: "STRING"}, topic: {type: "STRING"}, why: {type: "STRING"}}, required: ["q", "topic", "why"]}}},
        }, {lite: true});
        const a = JSON.parse((j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("") || "[]");
        const valid = new Set(topicsOf().map((t) => t.id));
        aiIdeas.list = (Array.isArray(a) ? a : []).filter((x) => x.q && valid.has(x.topic)).slice(0, 5)
          .map((x) => ({key: `q:${String(x.q).toLowerCase().trim().slice(0, 80)}`, kind: "query", label: `Search “${String(x.q).slice(0, 80)}”`, why: String(x.why || "").slice(0, 80), q: String(x.q).slice(0, 80), topic: x.topic}));
      } catch (err) {
        console.error(`Suggestions: ${err.message}`);
      }
    }
    for (const x of aiIdeas.list) if (!done.has(x.key)) out.push(x);
    return out.slice(0, 8);
  }
  async function searchCustom(sg) {
    if (used() + CUSTOM_COST > DAILY) throw new ApiError(429, "quota", "Today's YouTube searches are used up; try after 1:30 pm (India).");
    const qs = queries();
    const params = {part: "snippet", type: "video", videoDuration: "short", videoEmbeddable: "true", videoSyndicated: "true", maxResults: 25,
      relevanceLanguage: "en", safeSearch: "moderate", ...(sg.channelId ? {channelId: sg.channelId, order: "viewCount"} : {q: sg.q, order: "relevance"})};
    const a = await call("search", params, 100);
    const ids = [...new Set((a.items || []).map((x) => x.id?.videoId).filter(Boolean))];
    const known = new Set(db.prepare(`SELECT vid FROM yt WHERE vid IN (${ids.map(() => "?").join(",") || "''"})`).all(...ids).map((r) => r.vid));
    const fresh = ids.filter((x) => !known.has(x));
    const info = fresh.length ? await details(fresh) : new Map();
    const chan = channels();
    const now = Date.now();
    const cands = fresh.map((x) => ({vid: x, ...(info.get(x) ? spicyAssess(info.get(x), chan, qs, now) : {keep: false})})).filter((c) => c.keep)
      .sort((x, y) => y.score - x.score).slice(0, 12);
    const ins = db.prepare(`INSERT OR IGNORE INTO yt (vid, topic, searched, status, title, channel, channel_id, secs, w, h, thumb, score,
      views, likes, published, hd, flags, lang, kind, found_at, checked_at) VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const c of cands) { if (OWN_CHANNELS.has(c.channel_id)) continue; ins.run(c.vid, sg.topic, sg.topic, c.title, c.channel, c.channel_id, c.secs, c.w, c.h, c.thumb, c.score + 1,
      c.views, c.likes, c.published, c.hd, `from your likes, ${c.flags.replace(/^spicy(, )?/, "")}`.replace(/, $/, ""), c.lang, sg.spicy ? "spicy" : "topic", now, now); }
    if (cands.length) onFound();
    return {found: ids.length, added: cands.length};
  }
  app.get("/api/yt/suggest", async (_req, res) => {
    try { res.json({list: await suggestions(), left: Math.floor((DAILY - used()) / CUSTOM_COST)}); } catch (err) { fail(res, err); }
  });
  app.post("/api/yt/suggest/run", async (req, res) => {
    try {
      const sg = (await suggestions()).find((x) => x.key === req.body?.key);
      if (!sg) return res.json({ok: false, error: "That suggestion is gone"});
      if (used() + CUSTOM_COST > DAILY) { // today's quota is used up: keep your yes, run it first after the reset
        db.prepare("INSERT OR REPLACE INTO yt_custom (key, label, status, at, added, data) VALUES (?, ?, 'queued', ?, 0, ?)").run(sg.key, sg.label, Date.now(), JSON.stringify(sg));
        return res.json({ok: true, queued: true});
      }
      const r = await searchCustom(sg);
      db.prepare("INSERT OR REPLACE INTO yt_custom (key, label, status, at, added) VALUES (?, ?, 'done', ?, ?)").run(sg.key, sg.label, Date.now(), r.added);
      res.json({ok: true, ...r});
    } catch (err) {
      fail(res, err);
    }
  });
  app.post("/api/yt/suggest/dismiss", (req, res) => {
    const key = String(req.body?.key || "");
    if (!key) return res.status(400).json({ok: false});
    db.prepare("INSERT OR REPLACE INTO yt_custom (key, label, status, at, added) VALUES (?, '', 'no', ?, 0)").run(key, Date.now());
    res.json({ok: true});
  });

  app.post("/api/yt/search", async (req, res) => {
    try {
      res.json({ok: true, ...(await search(String(req.body?.topic || ""))), used: used()});
    } catch (err) {
      fail(res, err);
    }
  });

  // re-check every stored short now: fresh stats, new scores, weak unreviewed ones dropped (1 unit per 50)
  app.post("/api/yt/refresh", async (_req, res) => {
    try {
      res.json({ok: true, ...((await refresh(true)) || {busy: true}), used: used()});
    } catch (err) {
      fail(res, err);
    }
  });

  // approve ('ok'), reject ('no') or undo ('new'); optionally file it under another topic
  app.post("/api/yt/decide", (req, res) => {
    const {vid, status, topic, at} = req.body || {};
    const cur = db.prepare("SELECT decided_at, decided_by FROM yt WHERE vid = ?").get(vid);
    if (at && cur?.decided_by === "you" && cur.decided_at > at) return res.json({ok: true, stale: true}); // a newer decision of yours wins
    if (typeof vid !== "string" || !["ok", "no", "new"].includes(status)) return res.status(400).json({ok: false});
    if (topic !== undefined && !topicsOf().some((t) => t.id === topic)) return res.status(400).json({ok: false});
    const r = db.prepare("UPDATE yt SET status = ?, topic = COALESCE(?, topic), decided_at = ?, decided_by = 'you' WHERE vid = ? AND status != 'gone'")
      .run(status, topic ?? null, Number(at) || Date.now(), vid);
    res.json({ok: r.changes > 0});
  });

  // ---------- searches from your lectures and your "topics I don't know" box (server/study.mjs) ----------
  // Most-viewed first; kept when the title or tags name the topic (or the lecture's key words), or when it has
  // 1M+ views (the AI check then confirms it teaches the topic). Under 20,000 views is left out.
  const LEC_MIN_VIEWS = 20000;
  async function searchLecture(sg) {
    // most-viewed first; when none of those is on the topic (a "sinking fund" search mostly finds finance), by relevance
    const r = await searchLectureBy(sg, "viewCount");
    return r.added || used() + CUSTOM_COST > DAILY ? r : searchLectureBy(sg, "relevance");
  }
  async function searchLectureBy(sg, order) {
    if (used() + CUSTOM_COST > DAILY) throw new ApiError(429, "quota", "Today's YouTube searches are used up; they run after 1:30 pm (India).");
    const topics = topicsOf();
    const t = topics.find((x) => x.id === sg.topic);
    if (!t) return {found: 0, added: 0};
    const qs0 = queries();
    const qs = {...qs0, [t.id]: {...(qs0[t.id] || {}), k: [...new Set([...(qs0[t.id]?.k || []), ...(sg.k || [])])]}};
    const a = await call("search", {part: "snippet", type: "video", videoDuration: "short", videoEmbeddable: "true", videoSyndicated: "true",
      maxResults: 25, relevanceLanguage: "en", safeSearch: "moderate", q: sg.q, order}, 100);
    const ids = [...new Set((a.items || []).map((x) => x.id?.videoId).filter(Boolean))];
    const known = new Set(db.prepare(`SELECT vid FROM yt WHERE vid IN (${ids.map(() => "?").join(",") || "''"})`).all(...ids).map((r) => r.vid));
    const fresh = ids.filter((x) => !known.has(x));
    const info = fresh.length ? await details(fresh) : new Map();
    const chan = channels(), tp = taste(), now = Date.now();
    const unitTopics = topics.filter((x) => x.subject === t.subject && x.unit === t.unit);
    const cands = [];
    for (const id of fresh) {
      const v = info.get(id);
      const r = v ? assess(v, t.id, unitTopics, qs, chan, now) : {keep: false};
      if (!r.keep || r.views < LEC_MIN_VIEWS || (r.unsure && r.views < UNSURE_VIEWS)) continue;
      if (r.unsure) r.flags = [r.flags, "topic not in the title: the AI check decides"].filter(Boolean).join(", ");
      cands.push({vid: id, ...r, ts: tasteOf(r.title, r.channel, tp)});
    }
    const rank = (c) => c.score + c.ts.bonus + popBonus(c.views, c.likes);
    cands.sort((x, y) => rank(y) - rank(x));
    const keep = cands.slice(0, 8);
    const ins = db.prepare(`INSERT OR IGNORE INTO yt (vid, topic, searched, status, title, channel, channel_id, secs, w, h, thumb, score,
      views, likes, published, hd, flags, lang, kind, found_at, checked_at, taste, taste_bonus)
      VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'topic', ?, ?, ?, ?)`);
    for (const c of keep) { if (OWN_CHANNELS.has(c.channel_id)) continue; ins.run(c.vid, c.topic, t.id, c.title, c.channel, c.channel_id, c.secs, c.w, c.h, c.thumb, c.score + 1,
      c.views, c.likes, c.published, c.hd, [sg.why, c.flags].filter(Boolean).join(", "), c.lang, now, now, c.ts.hits.join(" · ") || null, c.ts.bonus); }
    if (keep.length) { onFound(); autoApprove(); }
    return {found: ids.length, added: keep.length};
  }
  /** Queue a lecture or "don't know" search (once per key); it runs as soon as the quota allows. */
  function queueSearch(sg) {
    const r = db.prepare("INSERT OR IGNORE INTO yt_custom (key, label, status, at, added, data) VALUES (?, ?, 'queued', ?, 0, ?)")
      .run(sg.key, sg.label, Date.now(), JSON.stringify({...sg, lecture: true}));
    if (r.changes) drain();
    return r.changes > 0;
  }
  const searchStatus = () => {
    const m = new Map(db.prepare("SELECT key, status, added FROM yt_custom WHERE key LIKE 'W:%' OR key LIKE 'L:%'").all().map((r) => [r.key, {status: r.status, added: r.added}]));
    return (key) => m.get(key) || null;
  };

  /** Approved shorts as feed clips (kept apart from your own clips). */
  function approvedClips(topics) {
    const byId = new Map(topics.map((t) => [t.id, t]));
    const rows = db.prepare(`SELECT vid, topic, title, channel, secs, w, h, thumb, ROUND(score + COALESCE(ai_bonus, 0) + COALESCE(taste_bonus, 0), 1) AS score, decided_at,
      views, likes, published, hd, flags, kind, searched, channel_id, ai_style, taste FROM yt WHERE status = 'ok' AND secs > 0 ORDER BY score DESC`).all().map((r) => ({...r, score: Math.round((r.score + popBonus(r.views, r.likes)) * 10) / 10}));
    const clips = [];
    let latest = 0;
    for (const r of rows) {
      const t = byId.get(r.topic);
      if (!t) continue;
      latest = Math.max(latest, r.decided_at || 0);
      clips.push({
        id: `yt:${r.vid}`, video: `yt:${r.vid}`, scene: "yt", topic: r.topic, subject: t.subject, unit: t.unit, kind: "yt",
        start: 0, end: r.secs, part: 1, parts: 1, title: r.title, line: "", thumb: null,
        yt: {id: r.vid, channel: r.channel, w: r.w, h: r.h, thumb: r.thumb, score: r.score,
          views: r.views, likes: r.likes, published: r.published, hd: !!r.hd, flags: r.flags || "", spicy: r.kind === "spicy", meme: r.kind === "spicy" && String(r.searched || "").startsWith("s.meme-"), channelId: r.channel_id || "", style: r.ai_style || "", taste: r.taste || ""},
      });
    }
    return {clips, version: `${rows.length}.${latest}`};
  }
  /** queue a full topic search (three searches) for a topic grown from a lecture */
  function queueTopic(id) {
    db.prepare("INSERT OR IGNORE INTO yt_queue (topic, added_at) VALUES (?, ?)").run(id, Date.now());
    drain();
  }
  return Object.assign(approvedClips, {queueSearch, searchStatus, queueTopic});
}

// You want mostly shorts around a million views and up, with a good share of likes: this lifts them on top of the
// score (which already counts views on a log scale), and pushes little-watched or badly liked ones down.
export function popBonus(views, likes) {
  const v = Number(views) || 0;
  let b = v >= 1e6 ? 2 : v >= 3e5 ? 1 : v >= 1e5 ? 0.3 : v < 3e4 ? -1 : 0;
  if (likes != null && v > 0) { const r = likes / v; b += r >= 0.04 ? 1 : r >= 0.025 ? 0.5 : r < 0.01 ? -0.5 : 0; }
  return b;
}
const withPop = (rows) => rows.map((r) => ({...r, score: Math.round((r.score + popBonus(r.views, r.likes)) * 10) / 10}));
