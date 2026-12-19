// News tied to the syllabus: Bing News, searched every 3 hours by the Mac and read by the AI, which keeps
// accurate, real stories (breakthroughs, AI, failures, projects, prices) with an emoji, one line on why each
// matters, and a three-beat glance. Each card shows the article's photo; tapping it plays the story as a
// short motion graphic (Glance). Away from the Mac the app reads the feed itself (not AI-read).
import {useEffect, useMemo, useState} from "react";
import {createPortal} from "react-dom";
import {Data, Filter} from "./model";
import {fmtAge, inFilter} from "./catalog";
import {Chips} from "./Chips";
import {Icon} from "./icons";
import {bingNews, getJSON, isApp, macReady, onNet, send} from "./net";
import {Glance, KIND, Scene, emojiOf, imgOf} from "./Glance";

export type NewsRow = {id: string; title: string; link: string; source: string; published: number | null; unit: string;
  ai_at: number | null; ai_keep: number | null; ai_score: number | null; ai_topic: string | null; ai_note: string | null; ai_kind: string | null;
  ai_emoji?: string | null; ai_beats?: string[]; ai_scene?: string | null; img?: string | null; img_remote?: string | null;
  audio?: string | null; audio_starts?: number[]; audio_dur?: number | null;
  read_at: number | null};
type NewsData = {rows: NewsRow[]; queries: {q: string; unit: string}[]; status?: {last: number; error: string}; _stale?: number};

const unitOf = (u: string) => { const m = /^(drcs|ppv)(\d)$/.exec(u || ""); return m ? {subject: m[1], unit: Number(m[2])} : {subject: "", unit: 0}; };
export const newsScope = (r: NewsRow, data: Data) => {
  const t = r.ai_topic ? data.topics.find((x) => x.id === r.ai_topic) : null;
  return t ? {subject: t.subject, unit: t.unit} : unitOf(r.unit);
};

/** The list, from the Mac (or its saved copy); with no Mac and no copy, straight from Bing News in the app. */
export function useNews() {
  const [d, setD] = useState<NewsData | null>(null);
  const [err, setErr] = useState("");
  const load = () => getJSON<NewsData>("/api/news").then(setD).catch(async (e) => {
    if (!isApp) return setErr(String(e.message || e));
    try { setD(await direct()); } catch (e2) { setErr(String((e2 as Error).message || e2)); }
  });
  useEffect(() => {
    load();
    const off = onNet((s) => { if (s.mac) load(); });
    const t = setInterval(load, 15 * 60e3);
    return () => { off(); clearInterval(t); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return {d, err, reload: load, setD};
}

async function direct(): Promise<NewsData> {
  const qs: {q: string; unit: string}[] = [
    {q: "AI structural design engineering", unit: "drcs1"}, {q: "building collapse structural failure India", unit: "drcs1"},
    {q: "earthquake resistant building design", unit: "drcs5"}, {q: "AI construction cost estimation", unit: "ppv1"},
    {q: "infrastructure project cost overrun delay India", unit: "ppv4"}, {q: "3D printed building concrete", unit: "drcs1"},
  ];
  const rows: NewsRow[] = [];
  const seen = new Set<string>();
  for (const {q, unit} of qs) {
    for (const it of await bingNews(q).catch(() => [])) {
      const id = it.title.toLowerCase().replace(/\W+/g, " ");
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push({id, title: it.title, link: it.link, source: it.source, published: it.published, unit, img_remote: it.thumb,
        ai_at: null, ai_keep: null, ai_score: null, ai_topic: null, ai_note: null, ai_kind: null, read_at: null});
    }
  }
  rows.sort((a, b) => (b.published || 0) - (a.published || 0));
  return {rows, queries: qs, _stale: Date.now()};
}

export function NewsCard({r, data, onOpen}: {r: NewsRow; data: Data; onOpen: (r: NewsRow) => void}) {
  const t = r.ai_topic ? data.topics.find((x) => x.id === r.ai_topic) : null;
  const u = newsScope(r, data);
  const unit = data.units.find((x) => x.subject === u.subject && x.unit === u.unit);
  const img = imgOf(r);
  const [broken, setBroken] = useState(false);
  return (
    <button className={`ncard${r.read_at ? " read" : ""}`} onClick={() => onOpen(r)}>
      <div className="nphoto">
        {img && !broken ? <img src={img} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} /> : <div className="nscene"><Scene name={r.ai_scene || "other"} /></div>}
        <span className="nemoji">{emojiOf(r)}</span>
        <span className="nplay">▶ Glance</span>
      </div>
      <div className="nbody">
        <div className="nhead">
          {r.ai_kind && <span className={`nkind ${r.ai_kind}`}>{KIND[r.ai_kind] ?? "News"}</span>}
          <span className="nsrc">{[r.source, fmtAge(r.published)].filter(Boolean).join(" · ")}</span>
        </div>
        <div className="ntitle">{r.title}</div>
        {r.ai_note && <div className="nnote">{r.ai_note}</div>}
        {unit && <div className="nunit"><span className={`dot ${unit.subject}`} />{unit.subjectName} · Unit {unit.unit}{t ? ` · ${t.name}` : ` · ${unit.name}`}</div>}
      </div>
    </button>
  );
}

export function markRead(r: NewsRow) {
  if (!r.ai_at) return; // a story read straight from Bing isn't on the Mac
  send("POST", "/api/news/mark", {id: r.id, read: true}, {key: `news:${r.id}`});
}

/** A list of stories plus the Glance player over it. */
export function useGlance(data: Data, setD: ReturnType<typeof useNews>["setD"]) {
  const [open, setOpen] = useState<{rows: NewsRow[]; start: number} | null>(null);
  const seen = (r: NewsRow) => {
    if (r.read_at) return;
    markRead(r);
    setD((x) => x && {...x, rows: x.rows.map((y) => (y.id === r.id ? {...y, read_at: Date.now()} : y))});
  };
  const el = open && createPortal(<Glance rows={open.rows} start={open.start} data={data} onClose={() => setOpen(null)} onSeen={seen} />, document.body);
  return {play: (rows: NewsRow[], r: NewsRow) => setOpen({rows, start: Math.max(0, rows.findIndex((x) => x.id === r.id))}), el};
}

export function News({data, filter, onFilter}: {data: Data; filter: Filter; onFilter: (f: Filter) => void}) {
  const {d, err, reload, setD} = useNews();
  const [kind, setKind] = useState("all");
  const glance = useGlance(data, setD);
  const rows = useMemo(() => (d?.rows || []).filter((r) => inFilter(filter, newsScope(r, data)) && (kind === "all" || r.ai_kind === kind)), [d, filter, kind, data]);
  const kinds = ["all", "breakthrough", "ai", "failure", "project", "prices", "code"];
  const emo: Record<string, string> = {breakthrough: "🚀", ai: "🤖", failure: "⚠️", project: "🏗️", prices: "💰", code: "📘"};
  return (
    <div className="newspage">
      <div className="chiprow newschips">
        <Chips data={data} filter={filter} onFilter={onFilter} />
      </div>
      <div className="chiprow">
        {rows.length > 0 && <button className="chip small playall" onClick={() => glance.play(rows, rows[0])}>▶ Play all</button>}
        {kinds.map((k) => (
          <button key={k} className={`chip small${kind === k ? " on" : ""}`} onClick={() => setKind(k)}>{k === "all" ? "All news" : `${emo[k]} ${KIND[k]}`}</button>
        ))}
        {macReady() && <button className="chip small" onClick={() => { send("POST", "/api/news/refresh", {}); setTimeout(reload, 60000); }} title="Search again now">
          <Icon name="sync" size={16} /> Refresh</button>}
      </div>
      <p className="newsabout">
        {d?._stale && !macReady()
          ? `Away from the Mac: ${d.rows.some((r) => r.ai_at) ? `saved list from ${fmtAge(d._stale)}` : "straight from Bing News, not read by the AI yet"}.`
          : "Searched every 3 hours and read by the AI: only accurate stories that connect to your syllabus. Tap one for a quick animated glance."}
        {d?.status?.error ? ` (${d.status.error})` : ""}
      </p>
      {err && !d && <div className="message">{err}</div>}
      <div className="newslist">
        {rows.map((r) => <NewsCard key={r.id} r={r} data={data} onOpen={(x) => glance.play(rows, x)} />)}
      </div>
      {d && rows.length === 0 && <p className="empty">No news for this unit yet. The Mac searches again every 3 hours.</p>}
      {glance.el}
    </div>
  );
}
