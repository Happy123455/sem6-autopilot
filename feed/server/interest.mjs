// The weekly interest check: what you watch and what you skip, lane by lane, this week against the weeks before.
// The feed reads it to decide how often each lane comes (your own videos, YouTube shorts, spicy, memes) and to rank
// down the video styles you keep skipping. "Déjà vu": topics taught in class this week that you first met in the feed.
//
// A card counts once per day: skipped if you left it within 3 s (the app sends a 'skip' event) and watched under
// 5 s of it that day, watched if you watched 3 s or more.
const DAY = 864e5, WEEK = 7 * DAY;

export function setupInterest(app, db, {syl, study}) {
  function lanes(now = Date.now()) {
    const d = syl.syllabus();
    const ownTopic = new Map(d.clips.map((c) => [c.id, c.topic]));
    const yt = new Map(db.prepare("SELECT vid, topic, kind, searched, ai_style, title FROM yt").all().map((r) => [r.vid, r]));
    const laneOf = (clip) => {
      if (!clip.startsWith("yt:")) return "own";
      const r = yt.get(clip.slice(3));
      if (!r) return "short";
      return r.kind === "spicy" ? (String(r.searched || "").startsWith("s.meme-") ? "meme" : "spicy") : "short";
    };
    const since = now - 4 * WEEK;
    const evs = db.prepare("SELECT kind, clip, secs, COALESCE(ended_at, received_at) AS at FROM events WHERE COALESCE(ended_at, received_at) >= ? ORDER BY at").all(since);
    const groups = new Map();
    for (const e of evs) {
      const k = `${e.clip}|${Math.floor((now - e.at) / DAY)}`;
      const g = groups.get(k) || {clip: e.clip, at: e.at, skips: 0, secs: 0};
      if (e.kind === "skip") g.skips++; else g.secs += e.secs || 0;
      groups.set(k, g);
    }
    const blank = () => ({shown: 0, skipped: 0, watched: 0, mins: 0});
    const weeks = [0, 1, 2, 3].map((w) => ({from: now - (w + 1) * WEEK, to: now - w * WEEK, lanes: {own: blank(), short: blank(), spicy: blank(), meme: blank()}}));
    const styles = {};
    for (const g of groups.values()) {
      const w = weeks[Math.floor((now - g.at) / WEEK)];
      if (!w) continue;
      const skipped = g.skips > 0 && g.secs < 5, watched = !skipped && g.secs >= 3;
      if (!skipped && !watched) continue;
      const l = w.lanes[laneOf(g.clip)];
      l.shown++; if (skipped) l.skipped++; else l.watched++;
      l.mins += g.secs / 60;
      // video styles (from the AI check), last two weeks
      const st = g.clip.startsWith("yt:") ? yt.get(g.clip.slice(3))?.ai_style : null;
      if (st && now - g.at < 2 * WEEK) {
        const s = (styles[st] ||= {shown: 0, skipped: 0});
        s.shown++; if (skipped) s.skipped++;
      }
    }
    for (const w of weeks) for (const l of Object.values(w.lanes)) { l.mins = Math.round(l.mins); l.rate = l.shown ? Math.round((l.skipped / l.shown) * 100) / 100 : null; }
    for (const s of Object.values(styles)) s.rate = Math.round((s.skipped / s.shown) * 100) / 100;

    // déjà vu: taught in class in the last 7 days, first watched in the feed at least a few hours before that lecture
    const taught = study.plan(now).taught || {};
    const names = new Map(d.topics.map((t) => [t.id, t.name]));
    const first = new Map(); // topic → first watch (3 s+) in the feed
    for (const r of db.prepare("SELECT clip, MIN(COALESCE(ended_at, received_at)) AS at, SUM(secs) AS s FROM events WHERE kind = 'watch' GROUP BY clip HAVING s >= 3").all()) {
      const y = r.clip.startsWith("yt:") ? yt.get(r.clip.slice(3)) : null;
      const topic = y ? y.topic : ownTopic.get(r.clip);
      if (!topic) continue;
      const f = first.get(topic);
      if (!f || r.at < f.at) first.set(topic, {at: r.at, clip: r.clip, title: y ? y.title : null, own: !y});
    }
    const dejavu = [];
    for (const [topic, at] of Object.entries(taught)) {
      const f = first.get(topic);
      if (!at || now - at > WEEK || !f || at - f.at < 6 * 3600e3) continue;
      dejavu.push({topic, name: names.get(topic) || topic, taughtAt: at, firstAt: f.at, clip: f.clip, title: f.title, own: f.own});
    }
    dejavu.sort((a, b) => b.taughtAt - a.taughtAt);
    return {at: now, weeks, styles, dejavu};
  }

  app.get("/api/interest", (_req, res) => {
    try { res.json(lanes()); } catch (err) { console.error(err); res.status(500).json({error: String(err)}); }
  });
  return {lanes};
}
