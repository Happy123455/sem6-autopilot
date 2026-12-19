// "Your YouTube taste": what you watch and like on YouTube, summed up on the Mac (data/taste.json).
// It re-ranks shorts and drives syllabus searches made in your style; a popular short that doesn't name its topic goes to the AI check, which watches it.
import {useCallback, useEffect, useState} from "react";
import {getJSON, macReady, macUrl, send} from "./net";

type Interest = {id: string; label: string; weight: number; on: boolean; why: string};
type Mix = {topic: string; hook: string; q: string; key: string; on: boolean; status: "queued" | "done" | null; added: number | null};
type TasteData = {
  ok: boolean; built: string; from: {history: number; likes: number; subscriptions: number};
  style: Record<string, string>; interests: Interest[]; channels: string[]; masala: Mix[];
  matched: number; cost: number; left: number;
};

type Daily = {days: {day: string; found: number; approved: number; rejected: number; waiting: number; searches: number; cleared: number}[];
  clearedTotal: number; reasons: {why: string; n: number}[]};

/** What came in from YouTube each day (links only: nothing is downloaded), and the shorts cleared out because you
 *  skipped them or they had few views (server/prune.mjs). */
function YtDaily() {
  const [d, setD] = useState<Daily | null>(null);
  useEffect(() => { getJSON<Daily>("/api/yt/daily").then(setD).catch(() => {}); }, []);
  if (!d?.days?.length) return null;
  const last7 = d.days.slice(-7), avg = (k: "found" | "approved") => Math.round(last7.reduce((a, x) => a + x[k], 0) / last7.length);
  const fmt = (s: string) => new Date(s + "T12:00").toLocaleDateString("en-IN", {weekday: "short", day: "numeric", month: "short"});
  return (
    <div className="tmix ytdaily">
      <b>📥 From YouTube, each day</b>
      <span>About {avg("found")} new shorts a day this week (links from the YouTube API, nothing downloaded); about {avg("approved")} pass the checks.
        {d.clearedTotal ? ` ${d.clearedTotal} cleared out so far: ${d.reasons.map((r) => `${r.n} ${r.why}`).join(", ")}.` : " Shorts you skip with few views, or that wait two weeks in Review, get cleared out."}</span>
      <table className="ytd">
        <thead><tr><th>Day</th><th>Found</th><th>In feed</th><th>Rejected</th><th>In Review</th><th>Cleared</th></tr></thead>
        <tbody>{d.days.slice(-10).reverse().map((x) => (
          <tr key={x.day}><td>{fmt(x.day)}</td><td>{x.found}</td><td>{x.approved}</td><td>{x.rejected}</td><td>{x.waiting}</td><td>{x.cleared || ""}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function Taste({topicName}: {topicName: (id: string) => string}) {
  const [d, setD] = useState<TasteData | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [showMix, setShowMix] = useState(false);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => {
    getJSON<TasteData>("/api/taste").then((j) => { if (j.ok) setD(j); else setErr("No taste profile yet."); })
      .catch(() => setErr("The taste profile lives on the Mac: connect to it once."));
  }, []);
  useEffect(load, [load]);
  if (!d) return err ? <section className="wellbeing taste"><h3>🎯 Your YouTube taste</h3><p className="note">{err}</p></section> : null;

  const toggle = (it: Interest) => {
    setD({...d, interests: d.interests.map((x) => (x.id === it.id ? {...x, on: !x.on} : x)),
      masala: d.masala.map((m) => (m.hook === it.id ? {...m, on: !it.on} : m))});
    send("POST", "/api/taste/interest", {id: it.id, on: !it.on}, {key: `taste:${it.id}`});
  };
  const waiting = d.masala.filter((m) => m.on && m.status === null);
  const queued = d.masala.filter((m) => m.status === "queued").length;
  const done = d.masala.filter((m) => m.status === "done");
  const found = done.reduce((a, m) => a + (m.added || 0), 0);
  const run = async () => {
    if (!macReady()) { setMsg("Connect to the Mac first."); return; }
    try {
      const r = await fetch(macUrl("/api/taste/run"), {method: "POST"}).then((x) => x.json());
      setMsg(r.left > 0 ? `Searching ${r.queued}… new finds appear in Review.` : `${r.queued} searches saved. Today's YouTube searches are used up, so they run first after 1:30 pm.`);
      load();
    } catch { setMsg("Couldn't reach the Mac."); }
  };
  const label = (id: string) => d.interests.find((x) => x.id === id)?.label ?? id;

  return (
    <section className="wellbeing taste">
      <h3>🎯 Your YouTube taste <small>from {d.from.history.toLocaleString()} watched · {d.from.likes.toLocaleString()} likes · {d.from.subscriptions} channels</small></h3>
      <div className="tstyle">{Object.values(d.style).map((s, i) => <p key={i}>{s}</p>)}</div>
      <div className="mslabel">What you like (tap one to turn it off)</div>
      <div className="tints">
        {d.interests.map((it) => (
          <div key={it.id} className={`tint${it.on ? " on" : ""}`}>
            <button className="tchip" aria-pressed={it.on} onClick={() => toggle(it)}>
              <span className="tw" style={{width: `${Math.round(it.weight * 100)}%`}} />
              <span className="tl">{it.label}</span>
            </button>
            <button className="twhy" aria-label={`Why ${it.label}`} onClick={() => setOpen(open === it.id ? null : it.id)}>?</button>
            {open === it.id && <p className="note">{it.why}</p>}
          </div>
        ))}
      </div>
      <p className="note">
        {d.matched} shorts in your list match your taste and rank higher; under each one, 🎯 says which part. A popular short (200K+ views) that
        doesn't name its topic in the title is still found: the AI check watches it and decides which topic it teaches.
      </p>
      <div className="tmix">
        <b>Syllabus × your taste</b>
        <span>{d.masala.length} searches, each one a topic mixed with one thing you like{done.length ? ` · ${done.length} done, ${found} shorts found` : ""}{queued ? ` · ${queued} waiting for 1:30 pm` : ""}</span>
        {waiting.length > 0 && (
          <button className="chip small on" onClick={run}>Find them ({waiting.length} searches, {waiting.length * d.cost} quota units)</button>
        )}
        {msg && <p className="note">{msg}</p>}
        <button className="chip small" onClick={() => setShowMix(!showMix)}>{showMix ? "Hide the searches" : "Show the searches"}</button>
        {showMix && (
          <ul className="tmixlist">
            {d.masala.map((m) => (
              <li key={m.key} className={m.on ? "" : "off"}>
                <b>{topicName(m.topic)}</b> × {label(m.hook)}
                <small>“{m.q}” · {m.status === "done" ? `${m.added} found` : m.status === "queued" ? "waiting" : m.on ? "not run yet" : "interest off"}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
      <YtDaily />
    </section>
  );
}
