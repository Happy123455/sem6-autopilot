import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {Clip, Data, Filter} from "./model";
import {fmtAge, fmtLen, fmtViews} from "./catalog";
import {playerBox} from "./youtube";
import {Chips} from "./Chips";
import {getJSON, send} from "./net";
import {LikeBar} from "./LikeBar";

type Row = {vid: string; topic: string; status: "new" | "ok" | "no"; title: string; channel: string; secs: number;
  w: number; h: number; thumb: string | null; score: number; views: number | null; likes: number | null;
  published: number | null; hd: number | null; flags: string | null; kind?: string | null;
  ai_topic: string | null; ai_conf: number | null; ai_teaches: number | null; ai_style: string | null; ai_lang: string | null;
  ai_clarity: number | null; ai_summary: string | null; ai_problems: string | null; ai_at: number | null; decided_by: string | null;
  channel_id?: string | null; review_seen_at?: number | null};

const STYLE: Record<string, string> = {animated_explainer: "animated explainer", whiteboard: "whiteboard", talking_head: "talking head",
  site_footage: "site footage", slides: "slides", other: "other style"};
const LANG: Record<string, string> = {en: "English", hi: "Hindi", en_hi_mixed: "English + Hindi", gu: "Gujarati", other: "other language", none: "no speech"};
/** Shorts this popular don't need watching: a look at the thumbnail is enough (the Quick review grid). */
export const QUICK_VIEWS = 1_000_000;
type Mode = "watch" | "seen" | "quick";

type Props = {
  data: Data; filter: Filter; onFilter: (f: Filter) => void; active: Clip | null;
  onActive: (c: Clip | null) => void; onScrolling: (b: boolean) => void; onCount: (n: number) => void;
  muted: boolean; onSound: () => void;
};

// saved on this device at once, sent to the Mac when it's reachable; the newest decision wins there
const post = (body: {vid: string; status: string; topic: string}) => send("POST", "/api/yt/decide", body, {key: `decide:${body.vid}`});

/** Swipe through the shorts the search found; approve or reject each with one tap. Only approved ones reach Home and Shorts. */
export function Review({data, filter, onFilter, onActive, onScrolling, onCount, muted, onSound}: Props) {
  const [all, setAll] = useState<Row[] | null>(null);
  const [mode, setMode] = useState<Mode>("watch");
  const [list, setList] = useState<Row[]>([]); // fixed while you review: deciding never reshuffles it (that used to skip a card)
  const [idx, setIdx] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const idxRef = useRef(0);
  const listRef = useRef<Row[]>([]);
  listRef.current = list;
  const topicOf = useCallback((id: string) => data.topics.find((t) => t.id === id), [data]);

  useEffect(() => {
    getJSON<{rows: Row[]}>("/api/yt/list").then((j) => setAll(j.rows || [])).catch(() => setAll([]));
  }, []);
  const inScope = useCallback((r: Row) => {
    const t = topicOf(r.topic);
    return !!t && (filter.subject === "all" || t.subject === filter.subject) && (!filter.unit || t.unit === filter.unit) && (!filter.topic || t.id === filter.topic);
  }, [topicOf, filter]);
  // 3D / animated and well viewed first, then clearer ones; old ones (3+ years) further down
  const prio = (r: Row) => (r.ai_style === "animated_explainer" || /3D/.test(r.flags || "") ? 3 : 0) + Math.log10(1 + (r.views || 0))
    + (r.ai_clarity ?? 5) * 0.3 - (r.published && Date.now() - r.published > 3 * 365.25 * 864e5 ? 1.5 : 0);
  const isQuick = (r: Row) => (r.views || 0) >= QUICK_VIEWS;
  const counts = useMemo(() => {
    const open = (all || []).filter((r) => r.status === "new" && inScope(r));
    return {watch: open.filter((r) => !isQuick(r) && !r.review_seen_at).length, seen: open.filter((r) => !isQuick(r) && r.review_seen_at).length,
      quick: open.filter(isQuick).length};
  }, [all, inScope]);

  // the list is built when the data first arrives, or you change the unit or the tab; not when you decide
  const loaded = !!all;
  useEffect(() => {
    if (!all) return;
    const pick = (r: Row) => r.status === "new" && inScope(r) &&
      (mode === "quick" ? isQuick(r) : !isQuick(r) && (mode === "seen" ? !!r.review_seen_at : !r.review_seen_at));
    setList(all.filter(pick).sort((a, b) => prio(b) - prio(a)));
    setIdx(0);
    idxRef.current = 0;
    if (box.current) box.current.scrollTop = 0;
  }, [loaded, filter, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const clipOf = useCallback((r: Row): Clip => {
    const t = topicOf(r.topic);
    return {
      id: `yt:${r.vid}`, video: `yt:${r.vid}`, scene: "", topic: r.topic, subject: t?.subject ?? "", unit: t?.unit ?? 0,
      kind: "yt", start: 0, end: r.secs, part: 1, parts: 1, title: r.title, line: "", thumb: null, review: true,
      yt: {id: r.vid, channel: r.channel, w: r.w || 16, h: r.h || 9, thumb: r.thumb, score: r.score, views: r.views, likes: r.likes,
        published: r.published, hd: !!r.hd, flags: r.flags ?? "", channelId: r.channel_id || "", style: r.ai_style || ""},
    };
  }, [topicOf]);

  // play the card you're on (the quick grid plays nothing)
  useEffect(() => {
    const r = mode === "quick" ? null : list[idx];
    onActive(r ? clipOf(r) : null);
  }, [idx, list, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const setRow = (vid: string, ch: Partial<Row>) => {
    setList((l) => l.map((x) => (x.vid === vid ? {...x, ...ch} : x)));
    setAll((a) => {
      const next = a && a.map((x) => (x.vid === vid ? {...x, ...ch} : x));
      if (next && ch.status) onCount(next.filter((x) => x.status === "new").length);
      return next;
    });
  };

  // swiped past without deciding: "seen, still to decide" (its own tab next time)
  const markSeen = (r: Row | undefined) => {
    if (!r || r.status !== "new" || r.review_seen_at) return;
    send("POST", "/api/yt/seen", {vid: r.vid}, {key: `seen:${r.vid}`});
    setRow(r.vid, {review_seen_at: Date.now()});
  };

  useEffect(() => {
    const el = box.current;
    if (!el || mode === "quick") return;
    let timer = 0, moving = false;
    const onScroll = () => {
      const off = Math.abs(el.scrollTop - idxRef.current * el.clientHeight);
      if (!moving && off > 24) { moving = true; onScrolling(true); }
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        moving = false;
        onScrolling(false);
        const i = Math.round(el.scrollTop / el.clientHeight);
        if (i !== idxRef.current) {
          if (i > idxRef.current) markSeen(listRef.current[idxRef.current]);
          idxRef.current = i;
          setIdx(i);
        }
      }, 140);
    };
    el.addEventListener("scroll", onScroll, {passive: true});
    return () => { el.removeEventListener("scroll", onScroll); clearTimeout(timer); };
  }, [onScrolling, list.length > 0, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quick (1M+): one tap approves every short on screen; the ones you flagged (tap a thumbnail) are rejected instead
  const [flags, setFlags] = useState<Set<string>>(() => new Set());
  const [bulk, setBulk] = useState<{ok: Row[]; no: Row[]} | null>(null);
  useEffect(() => { setFlags(new Set()); setBulk(null); }, [mode, filter]);
  const flip = (vid: string) => setFlags((f) => { const n = new Set(f); if (n.has(vid)) n.delete(vid); else n.add(vid); return n; });
  const approveAll = () => {
    const open = list.filter((r) => r.status === "new");
    const ok = open.filter((r) => !flags.has(r.vid)), no = open.filter((r) => flags.has(r.vid));
    for (const r of ok) { post({vid: r.vid, status: "ok", topic: r.topic}); setRow(r.vid, {status: "ok"}); }
    for (const r of no) { post({vid: r.vid, status: "no", topic: r.topic}); setRow(r.vid, {status: "no"}); }
    setBulk({ok, no});
    setFlags(new Set());
  };
  const undoAll = () => {
    for (const r of [...(bulk?.ok || []), ...(bulk?.no || [])]) { post({vid: r.vid, status: "new", topic: r.topic}); setRow(r.vid, {status: "new"}); }
    setBulk(null);
  };

  const decide = (r: Row, i: number, status: "ok" | "no" | "new") => {
    post({vid: r.vid, status, topic: r.topic});
    setRow(r.vid, {status});
    if (mode !== "quick" && status !== "new" && i === idxRef.current && i < list.length - 1) {
      setTimeout(() => box.current?.scrollTo({top: (i + 1) * box.current.clientHeight, behavior: "smooth"}), 450);
    }
  };

  const left = list.filter((r) => r.status === "new").length;
  const tabs: [Mode, string, number][] = [["watch", "To watch", counts.watch], ["seen", "Seen, undecided", counts.seen], ["quick", "⚡ Quick (1M+ views)", counts.quick]];
  const aiLine = (r: Row) => r.ai_at ? (
    <div className="ailine">
      <b>AI:</b> {r.ai_teaches ? `teaches ${topicOf(r.ai_topic || "")?.name ?? "?"}` : "doesn't really teach a syllabus topic"}
      {` · clarity ${r.ai_clarity}/10 · ${STYLE[r.ai_style || ""] ?? ""} · ${LANG[r.ai_lang || ""] ?? ""}`}
      {r.ai_summary && <div className="aisum">{r.ai_summary}</div>}
      {r.ai_problems && <div className="aiprob">⚠ {r.ai_problems}</div>}
    </div>
  ) : null;
  const buttons = (r: Row, i: number) => r.status === "new" ? (
    <div className="decide">
      <button className="reject" onClick={() => decide(r, i, "no")}>✕ Reject</button>
      <button className="approve" onClick={() => decide(r, i, "ok")}>✓ Approve</button>
    </div>
  ) : (
    <div className={`decided ${r.status}`}>
      {r.status === "ok" ? "Approved: it's in Home and Shorts now." : "Rejected."}
      <button className="linkbtn" onClick={() => decide(r, i, "new")}>Undo</button>
    </div>
  );

  return (
    <>
      <div className="shortsbar">
        <Chips data={data} filter={filter} onFilter={onFilter} compact topicChip />
        {muted && mode !== "quick" && <button className="chip small soundchip" onClick={onSound}>🔇 Sound</button>}
        <span className="reviewleft">{all ? `${left} to review` : ""}</span>
      </div>
      <div className="reviewtabs">
        {tabs.map(([m, label, n]) => (
          <button key={m} className={`chip small${mode === m ? " on" : ""}`} onClick={() => setMode(m)}>{label} <b>{n}</b></button>
        ))}
      </div>
      {all && list.length === 0 && (
        <div className="message">{mode === "seen" ? "Nothing seen and left undecided here." : mode === "quick" ? "Nothing here: shorts with 1M+ views that name their topic are approved on their own now. Only spicy ones waiting for the AI check show up here." : "Nothing waiting here. New finds from the daily search show up in this tab."}</div>
      )}
      {mode === "quick" ? (
        <>
          <div className="quickgrid bulk">
            <p className="quickabout">Over a million views: no need to watch. Tap a thumbnail to 🚩 flag one that isn't about its topic, then approve the rest in one go.</p>
            {list.map((r) => {
              const t = topicOf(r.topic);
              const flagged = flags.has(r.vid);
              return (
                <button key={r.vid} className={`qtile ${r.status}${flagged ? " flagged" : ""}`} disabled={r.status !== "new"} onClick={() => flip(r.vid)}
                  title={`${r.title} · ${r.channel}`}>
                  <span className="qimg">{r.thumb && <img src={r.thumb} alt="" loading="lazy" decoding="async" />}
                    <span className="qviews">{fmtViews(r.views)}</span>
                    {flagged && <span className="qmark">🚩</span>}
                    {r.status !== "new" && <span className="qmark">{r.status === "ok" ? "✓" : "✕"}</span>}
                  </span>
                  <span className="qt">{r.title}</span>
                  <span className="qtopic"><span className={`dot ${t?.subject}`} />{t?.name ?? ""}</span>
                </button>
              );
            })}
          </div>
          {list.length > 0 && (
            <div className="bulkbar">
              {bulk ? (
                <><span>✓ {bulk.ok.length} approved{bulk.no.length ? ` · ✕ ${bulk.no.length} flagged, rejected` : ""}</span>
                  <button className="chip small" onClick={undoAll}>Undo</button></>
              ) : (() => {
                const open = list.filter((r) => r.status === "new").length, nf = [...flags].filter((v) => list.some((r) => r.vid === v && r.status === "new")).length;
                return <button className="approve" disabled={!open} onClick={approveAll}>
                  ✓ Approve all {open - nf}{nf ? ` · reject ${nf} flagged` : ""}</button>;
              })()}
            </div>
          )}
        </>
      ) : (
        <div className="feed review" ref={box}>
          {list.map((r, i) => {
            const t = topicOf(r.topic);
            const unit = t && data.units.find((u) => u.subject === t.subject && u.unit === t.unit);
            const near = Math.abs(i - idx) <= 2;
            const likeRate = r.likes != null && r.views ? r.likes / r.views : null;
            const unitTopics = t ? data.topics.filter((x) => x.subject === t.subject && x.unit === t.unit).sort((a, b) => a.order - b.order) : [];
            return (
              <section key={r.vid} className={`card yt ${t?.subject ?? ""}`} style={playerBox("review", clipOf(r))}>
                <div className="band">{near && r.thumb && <img src={r.thumb} alt="" decoding="async" />}</div>
                <div className="info">
                  <div className="meta"><span className={`dot ${t?.subject}`} />{unit ? `${unit.subjectName} · Unit ${unit.unit} · ${unit.name}` : ""}
                    {r.review_seen_at ? <span className="seenpill">seen before</span> : null}</div>
                  <h2>{r.title}</h2>
                  <div className="sub">
                    <span>{r.channel}</span>
                    <span>{[fmtViews(r.views), likeRate != null ? `${(likeRate * 100).toFixed(1)}% likes` : "", fmtAge(r.published), fmtLen(r.secs)].filter(Boolean).join(" · ")}</span>
                    {r.flags && r.flags.split(",").filter(Boolean).map((f) => <span key={f} className="badge">{f.trim()}</span>)}
                  </div>
                  {aiLine(r)}
                  <LikeBar item={`yt:${r.vid}`} compact />
                  <label className="topicsel">
                    Topic
                    <select value={r.topic} disabled={r.status !== "new"} onChange={(e) => setRow(r.vid, {topic: e.target.value})}>
                      {unitTopics.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select>
                  </label>
                  {buttons(r, i)}
                </div>
                {i === 0 && list.length > 1 && <div className="hint">Swipe up for the next one (it'll wait under “Seen, undecided”)</div>}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
