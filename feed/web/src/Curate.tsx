import {useCallback, useEffect, useMemo, useState} from "react";
import {Data, fmt} from "./model";
import {getJSON, macUrl, send} from "./net";
import {LikeBar} from "./LikeBar";
import {likeOf} from "./likes";
import {Suggest} from "./Suggest";

type Row = {vid: string; topic: string; searched: string | null; status: "new" | "ok" | "no"; title: string; channel: string;
  secs: number; w: number; h: number; thumb: string | null; score: number;
  views: number | null; likes: number | null; published: number | null; hd: number | null; flags: string | null;
  decided_by?: string | null; taste?: string | null};
type Status = {key: boolean; used: number; limit: number; counts: Record<string, number>;
  searches: Record<string, {at: number; found: number; added: number}>; queue: string[]; searching: boolean};
type Tab = "new" | "ok" | "no";
type Sort = "best" | "views" | "likerate" | "newest" | "oldest" | "short" | "long" | "mine" | "topic";
const SORTS: [Sort, string][] = [["topic", "Syllabus order"], ["best", "Best score"], ["views", "Most views"], ["likerate", "Like %"],
  ["newest", "Newest"], ["oldest", "Oldest"], ["short", "Shortest"], ["long", "Longest"], ["mine", "Your likes"]];

const COST = 200; // two searches per topic: most relevant, and most-viewed 3D / animated

const post = (url: string, body: unknown) =>
  fetch(macUrl(url), {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)}).then((r) => r.json());

const KEY_CMD = `cd ~/Downloads/DRCS_Explainers/feed && read -rs "k?Paste your YouTube API key: " && printf 'YOUTUBE_API_KEY=%s\\n' "$k" > .env && chmod 600 .env && unset k && echo saved`;

/** Find YouTube shorts per topic (searched on the Mac), watch them here, approve or reject each one. */
export function Curate({data, onClose}: {data: Data; onClose: () => void}) {
  const [st, setSt] = useState<Status | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [unit, setUnit] = useState(`${data.units[0].subject}-${data.units[0].unit}`);
  const [tab, setTab] = useState<Tab>("new");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>(() => (localStorage.getItem("curateSort") as Sort) || "topic");
  useEffect(() => { try { localStorage.setItem("curateSort", sort); } catch { /* */ } }, [sort]);

  const reload = useCallback(() => Promise.all([
    getJSON<any>("/api/yt/status").then(setSt),
    getJSON<{rows: any[]}>("/api/yt/list").then((j) => setRows(j.rows || [])),
  ]).catch(() => setMsg("Can't reach the Mac.")), []);
  useEffect(() => { reload(); }, [reload]);
  const queued = st?.queue?.length ?? 0;
  useEffect(() => {
    if (!queued) return;
    const t = setInterval(reload, 5000);
    return () => clearInterval(t);
  }, [queued, reload]);
  const queueAll = (ids: string[]) => {
    setMsg("");
    post("/api/yt/queue", {topics: ids}).then(reload).catch(() => setMsg("Can't reach the Mac."));
  };

  const topicOf = useMemo(() => new Map(data.topics.map((t) => [t.id, t])), [data]);
  const unitKey = (topic: string) => { const t = topicOf.get(topic); return t ? `${t.subject}-${t.unit}` : ""; };
  const topics = data.topics.filter((t) => `${t.subject}-${t.unit}` === unit).sort((a, b) => a.order - b.order);
  const inUnit = rows.filter((r) => unitKey(r.topic) === unit);
  const rate = (r: Row) => (r.likes != null && r.views ? r.likes / r.views : -1);
  const by: Record<Sort, (a: Row, b: Row) => number> = {
    topic: (a, b) => (topicOf.get(a.topic)?.order ?? 0) - (topicOf.get(b.topic)?.order ?? 0) || b.score - a.score,
    best: (a, b) => b.score - a.score,
    views: (a, b) => (b.views ?? -1) - (a.views ?? -1),
    likerate: (a, b) => rate(b) - rate(a),
    newest: (a, b) => (b.published ?? 0) - (a.published ?? 0),
    oldest: (a, b) => (a.published ?? Infinity) - (b.published ?? Infinity),
    short: (a, b) => a.secs - b.secs,
    long: (a, b) => b.secs - a.secs,
    mine: (a, b) => likeOf(`yt:${b.vid}`) - likeOf(`yt:${a.vid}`) || b.score - a.score,
  };
  const shown = inUnit.filter((r) => r.status === tab).sort(by[sort]);
  const left = st ? Math.floor((st.limit - st.used) / COST) : 0;

  const search = async (ids: string[]) => {
    setMsg("");
    for (const id of ids) {
      setBusy(id);
      const r = await post("/api/yt/search", {topic: id}).catch(() => ({ok: false, error: "Can't reach the Mac."}));
      if (!r.ok) { setMsg(r.error || "Search failed."); break; }
      const weak = Object.values(r.dropped || {}).reduce((a: number, b) => a + (b as number), 0);
      setMsg(`${topicOf.get(id)?.name}: ${r.added} new to review${weak ? `, ${weak} weak ones left out (few views, off-topic, too short)` : ""}${r.known ? `, ${r.known} already in your list` : ""}.`);
    }
    setBusy(null);
    setTab("new");
    reload();
  };

  const decide = (r: Row, status: Tab, topic?: string) => {
    setRows((rs) => rs.map((x) => (x.vid === r.vid ? {...x, status, topic: topic ?? x.topic} : x)));
    send("POST", "/api/yt/decide", {vid: r.vid, status, topic}, {key: `decide:${r.vid}`}); // saved now, reaches the Mac when it can
    if (preview === r.vid && status !== r.status) setPreview(null);
  };

  return (
    <div className="sheet curate">
      <div className="sheethead">
        <h1>YouTube shorts</h1>
        <button className="chip" onClick={onClose}>Done</button>
      </div>
      <p className="note">
        The Mac searches YouTube for each topic (syllabus words only). Watch a short here, then approve it or reject it.
        Only approved ones appear in the feed, played in YouTube's own player. Nothing is downloaded.
      </p>

      <Suggest onFound={reload} />

      {st && !st.key && (
        <div className="keybox">
          <b>First, your YouTube API key.</b> Make one in Google Cloud Console (enable “YouTube Data API v3”, then
          Credentials → API key, restricted to that API). Then run this in Terminal on the Mac; it asks for the key without showing it:
          <code>{KEY_CMD}</code>
          <button className="chip small" onClick={reload}>I've added it</button>
        </div>
      )}
      {st?.key && (
        <p className="note">
          Today: {st.used.toLocaleString()} of {st.limit.toLocaleString()} quota units used, so about {left} more topic searches
          ({COST} units each). It resets at midnight Pacific time. Shorts with under 1,000 views, off-syllabus subjects, or
          titles that don't name the topic are left out; the rest are ranked by relevance, views, likes, trending and 3D animation.
        </p>
      )}
      {msg && <p className="note warn">{msg}</p>}
      {queued > 0 && (
        <p className="note">
          <b>{queued} topics queued.</b>{" "}
          {st?.searching ? "Searching now…" : `Waiting for tomorrow's quota: they carry on by themselves after midnight Pacific time, while the Mac's server is running.`}
        </p>
      )}

      <div className="row units wrap">
        {data.units.map((u) => {
          const k = `${u.subject}-${u.unit}`;
          const n = rows.filter((r) => r.status === "new" && unitKey(r.topic) === k).length;
          const ok = rows.filter((r) => r.status === "ok" && unitKey(r.topic) === k).length;
          return (
            <button key={k} className={`chip small ${u.subject}${unit === k ? " on" : ""}`} onClick={() => { setUnit(k); setPreview(null); }}>
              {u.subjectName} U{u.unit}{n ? ` · ${n} new` : ok ? ` · ${ok} ✓` : ""}
            </button>
          );
        })}
      </div>

      <ul className="ytopics">
        {topics.map((t) => {
          const s = st?.searches[t.id];
          const ok = inUnit.filter((r) => r.topic === t.id && r.status === "ok").length;
          const n = inUnit.filter((r) => r.topic === t.id && r.status === "new").length;
          return (
            <li key={t.id}>
              <div>
                <div className="tname">{t.name}</div>
                <div className="tstat">
                  {ok ? `${ok} approved` : "none approved"}{n ? ` · ${n} to review` : ""}
                  {s ? ` · searched ${ago(s.at)}` : st?.queue?.includes(t.id) ? " · queued" : ""}
                </div>
              </div>
              <button className="chip small" disabled={!st?.key || !!busy || left < 1} onClick={() => search([t.id])}>
                {busy === t.id ? "Searching…" : s ? "Search again" : "Search"}
              </button>
            </li>
          );
        })}
      </ul>
      {st?.key && (() => {
        const todo = topics.filter((t) => !st.searches[t.id] && !st.queue?.includes(t.id)).map((t) => t.id);
        return todo.length > 0 && (
          <button className="keepall" disabled={!!busy} onClick={() => queueAll(todo)}>
            Search the {todo.length} topics not searched yet ({todo.length * COST} units; any over today's quota run tomorrow)
          </button>
        );
      })()}

      <div className="row tabs">
        {(["new", "ok", "no"] as Tab[]).map((k) => (
          <button key={k} className={`chip small${tab === k ? " on" : ""}`} onClick={() => setTab(k)}>
            {k === "new" ? "To review" : k === "ok" ? "Approved" : "Rejected"} ({inUnit.filter((r) => r.status === k).length})
          </button>
        ))}
        <select className="chip small sortsel" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort by">
          {SORTS.map(([v, l]) => <option key={v} value={v}>Sort: {l}</option>)}
        </select>
      </div>
      {shown.length === 0 && (
        <p className="note">{tab === "new" ? (st?.key ? "Nothing to review in this unit. Search a topic above." : "Add the API key first.") : "None here."}</p>
      )}
      <ul className="qlist">
        {shown.map((r) => (
          <li key={r.vid} className="qitem ycand">
            {preview === r.vid ? (
              <div className="ypreview" style={{aspectRatio: `${r.w} / ${r.h}`}}>
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${r.vid}?playsinline=1&rel=0&autoplay=1`}
                  title={r.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
                />
              </div>
            ) : (
              <button className="ythumb" onClick={() => setPreview(r.vid)}>
                {r.thumb && <img src={r.thumb} alt="" loading="lazy" />}
                <span>▶ Watch</span>
              </button>
            )}
            <div className="qq">{r.title}</div>
            <div className="qtopic">
              <span>{r.channel} · {fmt(r.secs)}{r.h > r.w ? " · vertical" : ""}{r.hd ? " · HD" : ""}</span>
              <span>score {r.score}</span>
            </div>
            <div className="yqual">
              {r.views != null && <span>{big(r.views)} views</span>}
              {r.likes != null && r.views ? <span>{big(r.likes)} likes ({((100 * r.likes) / r.views).toFixed(1)}%)</span> : null}
              {r.published && <span>{age(r.published)}</span>}
              {(r.flags || "").split(", ").filter(Boolean).map((f) => <b key={f} className={`badge ${f.startsWith("3D") ? "b3d" : "btrend"}`}>{f}</b>)}
              {r.status === "ok" && r.decided_by === "views" && <b className="badge bauto">auto: 1M+ views</b>}
              {r.status === "ok" && r.decided_by === "ai" && <b className="badge bauto">auto: AI check</b>}
              {r.taste && <b className="badge btaste">🎯 {r.taste}</b>}
            </div>
            <label className="ysel">
              Topic{" "}
              <select value={r.topic} onChange={(e) => decide(r, r.status, e.target.value)}>
                {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {r.searched && r.searched !== r.topic && <small> (found searching “{topicOf.get(r.searched)?.name}”)</small>}
            </label>
            <LikeBar item={`yt:${r.vid}`} compact />
            <div className="qbtns">
              {r.status !== "no" && <button className="drop" onClick={() => decide(r, "no")}>Reject</button>}
              {r.status !== "new" && <button className="undo" onClick={() => decide(r, "new")}>Undo</button>}
              {r.status !== "ok" && <button className="keep" onClick={() => decide(r, "ok")}>Approve</button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function big(n: number) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k`;
  return String(n);
}

function age(at: number) {
  const d = (Date.now() - at) / 86400000;
  if (d < 1) return "today";
  if (d < 45) return `${Math.round(d)} days ago`;
  if (d < 540) return `${Math.round(d / 30)} months ago`;
  return `${Math.round(d / 365)} years ago`;
}

function ago(at: number) {
  const m = Math.round((Date.now() - at) / 60000);
  if (m < 2) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}
