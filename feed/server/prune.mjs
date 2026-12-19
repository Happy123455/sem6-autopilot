// Clearing out YouTube shorts you ignore: an approved short you keep skipping, or one you skipped that has few views,
// a weak AI score or a talking-head / slides style, or one that's low quality (few views, old, poor AI clarity or like rate), is taken out of the feed; a short that
// waited two weeks for review with few views is dropped from the Review list. Never one you liked, saved to a
// playlist or approved by hand. Runs on start and every 6 hours; each removal is marked decided_by = 'auto' with the
// reason in `pruned`. /api/yt/daily: what came in from YouTube each day, and what was cleared out.
const DAY = 864e5;

export function setupPrune(app, db) {
  try { db.exec("ALTER TABLE yt ADD COLUMN pruned TEXT"); } catch { /* already there */ }

  function keepers() {
    const keep = new Set(db.prepare("SELECT item FROM likes WHERE value >= 1").all().map((r) => r.item.replace(/^yt:/, "")));
    for (const p of db.prepare("SELECT items FROM playlists WHERE deleted = 0").all()) {
      try { for (const x of JSON.parse(p.items)) { const id = typeof x === "string" ? x : x?.id || x?.item; if (id) keep.add(String(id).replace(/^yt:/, "")); } } catch { /* ignore */ }
    }
    return keep;
  }

  function prune(now = Date.now()) {
    const keep = keepers();
    // per short: days it was skipped on, seconds watched
    const act = new Map();
    for (const r of db.prepare(`SELECT clip, kind, secs, COALESCE(ended_at, received_at) AS at FROM events WHERE clip LIKE 'yt:%'`).all()) {
      const vid = r.clip.slice(3), a = act.get(vid) || {skipDays: new Set(), secs: 0};
      if (r.kind === "skip") a.skipDays.add(Math.floor(r.at / DAY)); else a.secs += r.secs || 0;
      act.set(vid, a);
    }
    const out = [];
    const rows = db.prepare(`SELECT vid, status, decided_by, views, likes, published, secs, ai_clarity, ai_style, found_at FROM yt WHERE status IN ('ok', 'new')`).all();
    for (const r of rows) {
      if (keep.has(r.vid) || r.decided_by === "you") continue;
      const a = act.get(r.vid), skips = a ? a.skipDays.size : 0, watched = a ? a.secs : 0;
      const views = r.views || 0, likeRate = r.likes != null && views ? r.likes / views : null;
      const age = r.published ? (now - r.published) / DAY : 0;
      let why = null;
      if (r.status === "ok") {
        if (skips >= 2 && watched < 5) why = `skipped on ${skips} days, never watched`;
        else if (skips >= 1 && watched < 5 && views < 20000) why = `skipped, only ${views.toLocaleString("en-IN")} views`;
        else if (skips >= 1 && watched < 5 && ((r.ai_clarity != null && r.ai_clarity <= 6) || ["talking_head", "slides"].includes(r.ai_style)))
          why = `skipped, and ${r.ai_clarity != null && r.ai_clarity <= 6 ? `the AI check rated it ${r.ai_clarity}/10` : `a ${r.ai_style.replace("_", " ")} video`}`;
        else if (watched < (r.secs || 60) / 2 && views < 3000 && age > 90 && (r.ai_clarity != null ? r.ai_clarity <= 5 : likeRate != null && likeRate < 0.01))
          why = `low quality: ${views.toLocaleString("en-IN")} views${r.ai_clarity != null ? `, clarity ${r.ai_clarity}/10` : ""}`;
      } else if (r.found_at && now - r.found_at > 14 * DAY && views < 20000 && watched < 5) {
        why = `waited 2 weeks for review, only ${views.toLocaleString("en-IN")} views`;
      }
      if (why) out.push([r.vid, why]);
    }
    const upd = db.prepare("UPDATE yt SET status = 'no', decided_by = 'auto', decided_at = ?, pruned = ? WHERE vid = ?");
    db.exec("BEGIN");
    try { for (const [vid, why] of out) upd.run(now, why, vid); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; }
    if (out.length) console.log(`Cleared ${out.length} YouTube shorts you ignore or with few views`);
    return out.length;
  }
  setTimeout(() => { try { prune(); } catch (e) { console.error("prune:", e.message); } }, 20000);
  setInterval(() => { try { prune(); } catch (e) { console.error("prune:", e.message); } }, 6 * 3600e3);

  app.get("/api/yt/daily", (_req, res) => {
    const since = Date.now() - 14 * DAY;
    const day = (col) => `date(${col} / 1000, 'unixepoch', 'localtime')`;
    const found = db.prepare(`SELECT ${day("found_at")} AS day, COUNT(*) AS found, SUM(status = 'ok') AS approved, SUM(status = 'new') AS waiting,
      SUM(status = 'no' AND COALESCE(decided_by, '') != 'auto') AS rejected FROM yt WHERE found_at >= ? GROUP BY day ORDER BY day`).all(since);
    const cleared = db.prepare(`SELECT ${day("decided_at")} AS day, COUNT(*) AS n FROM yt WHERE decided_by = 'auto' AND decided_at >= ? GROUP BY day`).all(since);
    const searches = db.prepare(`SELECT ${day("at")} AS day, COUNT(*) AS n FROM yt_search WHERE at >= ? GROUP BY day`).all(since);
    const by = (rows, k) => Object.fromEntries(rows.map((r) => [r.day, r[k]]));
    const cl = by(cleared, "n"), se = by(searches, "n");
    const days = [...new Set([...found.map((r) => r.day), ...Object.keys(cl), ...Object.keys(se)])].sort();
    const f = Object.fromEntries(found.map((r) => [r.day, r]));
    const reasons = db.prepare(`SELECT CASE WHEN pruned LIKE 'skipped on%' THEN 'skipped on 2+ days' WHEN pruned LIKE 'skipped, only%' THEN 'skipped, few views' WHEN pruned LIKE 'skipped, and%' THEN 'skipped, and boring'
      WHEN pruned LIKE 'low quality%' THEN 'low quality' ELSE 'waited 2 weeks in Review' END AS why, COUNT(*) AS n FROM yt WHERE decided_by = 'auto' GROUP BY why ORDER BY n DESC`).all();
    res.json({days: days.map((d) => ({day: d, found: f[d]?.found || 0, approved: f[d]?.approved || 0, rejected: f[d]?.rejected || 0, waiting: f[d]?.waiting || 0,
      searches: se[d] || 0, cleared: cl[d] || 0})), clearedTotal: db.prepare("SELECT COUNT(*) AS n FROM yt WHERE decided_by = 'auto'").get().n, reasons});
  });
  app.post("/api/yt/prune", (_req, res) => res.json({cleared: prune()}));
  return {prune};
}
