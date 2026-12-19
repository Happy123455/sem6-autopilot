// Digital wellbeing: how long you spend in the app, by day and by tab, and how much of it was watching your own
// videos versus YouTube shorts. Time is counted while the app is on screen, a few seconds at a time, kept on the
// phone and sent to the Mac with everything else. An optional daily limit shows a gentle note once you pass it.
import {useEffect, useMemo, useState} from "react";
import {pendingEvents, recordUsage} from "./tracker";
import {getJSON} from "./net";

export const dayOf = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const TICK = 5, FLUSH = 60;
const buf = new Map<string, number>(); // "day|tab" → seconds not yet in the outbox
const session = new Map<string, number>(); // "day|tab" → seconds counted since the app opened
const subs = new Set<() => void>();

function flush() {
  for (const [k, secs] of buf) { const [day, tab] = k.split("|"); recordUsage(day, tab, secs); }
  buf.clear();
}
/** Start counting. `tabNow` says which part of the app is on screen. Returns a stop function. */
export function startUsage(tabNow: () => string) {
  let n = 0;
  const t = setInterval(() => {
    if (document.hidden) return;
    const k = `${dayOf()}|${tabNow()}`;
    buf.set(k, (buf.get(k) || 0) + TICK);
    session.set(k, (session.get(k) || 0) + TICK);
    if (++n % (FLUSH / TICK) === 0) flush();
    subs.forEach((f) => f());
  }, TICK * 1000);
  const onVis = () => { if (document.hidden) flush(); };
  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("pagehide", flush);
  return () => { clearInterval(t); flush(); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", flush); };
}
const sessionToday = () => { const d = dayOf(); let s = 0; for (const [k, v] of session) if (k.startsWith(d)) s += v; return s; };

type Row = {day: string; tab: string; secs: number};
type Usage = {usage: Row[]; watch: {day: string; yt: number; own: number}[]};
/** Everything known: the Mac's record plus what's still on this phone (offline time, the last minute). */
async function loadUsage(): Promise<Usage> {
  const u: Usage = await getJSON<Usage>("/api/usage").catch(() => ({usage: [], watch: []}));
  const rows = [...u.usage];
  for (const e of await pendingEvents()) if (e.kind === "usage") rows.push({day: e.day, tab: e.tab, secs: e.secs});
  for (const [k, secs] of buf) { const [day, tab] = k.split("|"); rows.push({day, tab, secs}); }
  return {usage: rows, watch: u.watch};
}

const GOALS: [number, string][] = [[0, "No limit"], [30, "30 min"], [45, "45 min"], [60, "1 hour"], [90, "1½ hours"], [120, "2 hours"]];
const goalMin = () => Number(localStorage.getItem("dailyGoal") || 0);
export const fmtDur = (s: number) => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim(); };
const TABS: Record<string, [string, string]> = {
  home: ["🏠", "Home"], shorts: ["📱", "Shorts"], watch: ["🎬", "Watching videos"], review: ["✅", "Review"],
  news: ["📰", "News"], planner: ["🗓️", "Planner"], you: ["👤", "You"],
};

/** A gentle note when today's time passes your limit (once a day; tap to hide). */
export function useLimitNote() {
  const [base, setBase] = useState<number | null>(null);
  const [, tick] = useState(0);
  const [hidden, setHidden] = useState(() => localStorage.getItem("limitNoteHidden") === dayOf());
  useEffect(() => {
    // what was already counted today before this visit; this visit's time is added as it goes
    const start = sessionToday();
    loadUsage().then((u) => setBase(u.usage.filter((r) => r.day === dayOf()).reduce((a, r) => a + r.secs, 0) - start)).catch(() => setBase(0));
    const f = () => tick((x) => x + 1);
    subs.add(f);
    return () => { subs.delete(f); };
  }, []);
  const goal = goalMin();
  if (base === null || !goal || hidden) return null;
  const today = base + sessionToday();
  if (today < goal * 60) return null;
  return (
    <div className="limitnote" role="status">
      <span>🌿 {fmtDur(today)} in the app today, past your {fmtDur(goal * 60)} limit. A short break, or one quick quiz and done?</span>
      <button className="chip small" onClick={() => { localStorage.setItem("limitNoteHidden", dayOf()); setHidden(true); }}>OK</button>
    </div>
  );
}

export function Wellbeing() {
  const [u, setU] = useState<Usage | null>(null);
  const [goal, setGoal] = useState(goalMin);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => { loadUsage().then(setU); const t = setInterval(() => loadUsage().then(setU), 30e3); return () => clearInterval(t); }, []);

  const view = useMemo(() => {
    if (!u) return null;
    const days: string[] = [];
    for (let i = 6; i >= 0; i--) days.push(dayOf(Date.now() - i * 864e5));
    const tot = new Map<string, number>(), byTab = new Map<string, Map<string, number>>();
    for (const r of u.usage) {
      tot.set(r.day, (tot.get(r.day) || 0) + r.secs);
      const m = byTab.get(r.day) || byTab.set(r.day, new Map()).get(r.day)!;
      m.set(r.tab, (m.get(r.tab) || 0) + r.secs);
    }
    const watch = new Map(u.watch.map((w) => [w.day, w]));
    // days before time was counted (or offline gaps) still show at least the watching recorded
    const week = days.map((d) => { const own = watch.get(d)?.own || 0, yt = watch.get(d)?.yt || 0; return {d, secs: Math.max(tot.get(d) || 0, own + yt), own, yt}; });
    const max = Math.max(60 * 10, goal * 60, ...week.map((w) => w.secs));
    const used = week.filter((w) => w.secs > 0);
    const avg = used.length ? used.reduce((a, w) => a + w.secs, 0) / used.length : 0;
    // study streak: days in a row (up to today) with at least 5 minutes of your own videos
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const d = dayOf(Date.now() - i * 864e5);
      if ((watch.get(d)?.own || 0) >= 300) streak++;
      else if (i > 0) break;
    }
    return {week, max, avg, streak, byTab};
  }, [u, goal]);

  if (!view) return <section className="wellbeing"><h3>⏱️ Your time</h3><p className="note">Loading…</p></section>;
  const today = dayOf();
  const sel = pick || today;
  const w = view.week.find((x) => x.d === sel) || view.week[6];
  const tabs = [...(view.byTab.get(sel) || new Map()).entries()].sort((a, b) => b[1] - a[1]);
  const watched = w.own + w.yt;
  const label = (d: string) => (d === today ? "Today" : new Date(d + "T12:00").toLocaleDateString(undefined, {weekday: "short"}));
  return (
    <section className="wellbeing">
      <h3>⏱️ Your time <small>digital wellbeing</small></h3>
      <div className="wbtop">
        <div className="wbbig">
          <b>{fmtDur(w.secs)}</b>
          <span>{sel === today ? "today" : new Date(sel + "T12:00").toLocaleDateString(undefined, {weekday: "long", day: "numeric", month: "short"})}</span>
        </div>
        <div className="wbstats">
          <span><b>{fmtDur(view.avg)}</b> daily average</span>
          <span><b>{view.streak} day{view.streak === 1 ? "" : "s"}</b> study streak 🔥</span>
        </div>
      </div>
      <div className="wbchart" role="img" aria-label="Time in the app over the last 7 days">
        {goal > 0 && <div className="wbgoal" style={{bottom: `${(goal * 60 / view.max) * 100}%`}}><span>limit</span></div>}
        {view.week.map((x, i) => (
          <button key={x.d} className={`wbcol${x.d === sel ? " on" : ""}${goal && x.secs > goal * 60 ? " over" : ""}`} onClick={() => setPick(x.d)}>
            <span className="wbbar" style={{height: `${(x.secs / view.max) * 100}%`, animationDelay: `${i * 60}ms`}}>
              <i style={{height: `${x.secs ? Math.min(100, (x.own / x.secs) * 100) : 0}%`}} />
            </span>
            <small>{label(x.d)}</small>
          </button>
        ))}
      </div>
      <p className="wblegend"><i className="own" /> your videos <i className="app" /> everything else in the app</p>
      {watched > 0 && (
        <div className="wbsplit">
          <span>Watching {fmtDur(watched)}:</span>
          <span className="wbsbar"><i style={{width: `${(w.own / watched) * 100}%`}} /></span>
          <span>{fmtDur(w.own)} yours · {fmtDur(w.yt)} YouTube</span>
        </div>
      )}
      <ul className="wbtabs">
        {tabs.map(([t, s]) => (
          <li key={t}>
            <span>{TABS[t]?.[0] || "•"} {TABS[t]?.[1] || t}</span>
            <span className="wbtbar"><i style={{width: `${(s / (tabs[0]?.[1] || 1)) * 100}%`}} /></span>
            <b>{fmtDur(s)}</b>
          </li>
        ))}
        {tabs.length === 0 && <li className="note">Nothing counted for this day.</li>}
      </ul>
      <label className="wbgoalsel">
        Daily limit{" "}
        <select value={goal} onChange={(e) => { const g = Number(e.target.value); localStorage.setItem("dailyGoal", String(g)); localStorage.removeItem("limitNoteHidden"); setGoal(g); }}>
          {GOALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <small>A gentle note when you pass it. Nothing is blocked.</small>
      </label>
    </section>
  );
}
