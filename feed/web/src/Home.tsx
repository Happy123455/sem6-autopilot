import {MutableRefObject, useEffect, useMemo, useRef, useState} from "react";
import {useBack} from "./screen";
import {createPortal} from "react-dom";
import {Data, Filter, SEEN, STAGE_RANK, STARTED, SUBJ, Views, stageOf, topicState} from "./model";
import {Ctx} from "./recommend";
import {DEFAULT_OPTS, Entry, OPT_GROUPS, Opts, activeCount, applyOpts, entrySeen, fmtAge, fmtLen, fmtViews, inFilter, syllabusOrder} from "./catalog";
import {Chips, TopicRow} from "./Chips";
import {Icon, Logo} from "./icons";
import {NewsCard, newsScope, useGlance, useNews} from "./News";
import {SyncChip} from "./Sync";
import {MenuButton} from "./Yt";
import {Suggest} from "./Suggest";
import {PipelineBar, usePipeline} from "./Pipeline";
import {TasksPanel} from "./Tasks";
import {Study} from "./Study";
import {likeOf} from "./likes";

type Props = {
  data: Data; catalog: Entry[]; views: Views; ver: number; lastAt: Record<string, Map<number, number>>; ctx: MutableRefObject<Ctx>;
  filter: Filter; onFilter: (f: Filter) => void; opts: Opts; onOpts: (o: Opts) => void; query: string; onQuery: (q: string) => void;
  onOpen: (e: Entry, list?: Entry[], title?: string) => void; onHome: () => void; onNews: () => void; onYou: () => void;
};

export function Home({data, catalog, views, ver, lastAt, ctx, filter, onFilter, opts, onOpts, query, onQuery, onOpen, onHome, onNews, onYou}: Props) {
  const news = useNews();
  const topNews = useMemo(() => (news.d?.rows || []).filter((r) => !r.read_at && (r.ai_keep || !r.ai_at) && inFilter(filter, newsScope(r, data))).slice(0, 8),
    [news.d, filter, data]);
  const glance = useGlance(data, news.setD);
  const [searching, setSearching] = useState(!!query);
  const pipe = usePipeline();
  useBack(searching, () => { setSearching(false); onQuery(""); });
  const [sheet, setSheet] = useState(false);
  const scoped = useMemo(() => catalog.filter((e) => inFilter(filter, e) && (!filter.topic || e.topics.includes(filter.topic))).sort(syllabusOrder), [catalog, filter]);
  const nOpts = activeCount(opts);
  const results = query.trim() || nOpts > 0;

  const shelves = useMemo(() => {
    if (results) return null;
    const lastSeen = (e: Entry) => Math.max(0, ...e.clips.map((c) => Math.max(0, ...(lastAt[c.video] ? [...lastAt[c.video].entries()].filter(([s]) => s >= c.start - 1 && s < c.end).map(([, at]) => at) : []))));
    // partly watched clips and shorts, most recent first
    const resume = scoped.filter((e) => e.kind !== "video" && !e.vertical)
      .map((e) => ({e, s: entrySeen(e, views), at: lastSeen(e)}))
      .filter((x) => x.s >= STARTED && x.s < SEEN).sort((a, b) => b.at - a.at).map((x) => x.e).slice(0, 10);
    // the first clip of each topic you haven't started, in syllabus order
    const shown = new Set(resume.map((e) => e.key));
    const upNext: Entry[] = [];
    // what's coming up in class first; units not reached yet and tested units stay out (unless you picked a unit)
    const sRank = (t: {id: string}) => (filter.unit ? 0 : STAGE_RANK[stageOf(data, t.id)]);
    for (const t of data.topics.filter((t) => inFilter(filter, t) && sRank(t) <= STAGE_RANK.recall)
      .sort((a, b) => sRank(a) - sRank(b) || SUBJ.indexOf(a.subject) - SUBJ.indexOf(b.subject) || a.unit - b.unit || a.order - b.order)) {
      if (upNext.length >= 8) break;
      if (topicState(t, data, views).seen >= STARTED) continue;
      const e = scoped.find((x) => x.kind === "clip" && x.topics[0] === t.id && !shown.has(x.key));
      if (e) { upNext.push(e); shown.add(e.key); }
    }
    // your likes lift channels, topics and styles you liked; "not for me" hides a short
    const prefs = ctx.current?.prefs;
    const boost = (e: Entry) => (prefs ? prefs.boost(e.clips[0]) : 0);
    const hidden = (e: Entry) => !e.mine && !!prefs?.hidden(e.clips[0]);
    const rank = (l: Entry[]) => l.filter((e) => !hidden(e)).map((e) => ({e, s: entrySeen(e, views)}))
      .sort((a, b) => Number(a.s >= SEEN) - Number(b.s >= SEEN) || (b.e.score + boost(b.e)) - (a.e.score + boost(a.e))).map((x) => x.e);
    const spicy = rank(scoped.filter((e) => e.spicy));
    const shorts = rank(scoped.filter((e) => e.vertical && !e.spicy));
    // more like what you liked: unwatched YouTube shorts from liked channels and topics
    const becauseLiked = prefs && prefs.liked > 0
      ? scoped.filter((e) => e.kind === "yt" && !hidden(e) && likeOf(`yt:${e.clips[0].yt!.id}`) === 0 && entrySeen(e, views) < SEEN && boost(e) > 0.5)
        .sort((a, b) => boost(b) - boost(a) || b.score - a.score).slice(0, 14)
      : [];
    const videos = scoped.filter((e) => e.kind === "video");
    const rest = scoped.filter((e) => e.kind !== "video" && !e.vertical && !e.spicy && !shown.has(e.key));
    // your YouTube taste (🎯): approved shorts that match the most of what you like, not yet seen
    const likedKeys = new Set(becauseLiked.map((e) => e.key));
    const tasteN = (e: Entry) => (e.clips[0].yt?.taste ? e.clips[0].yt.taste.split(" · ").length : 0);
    const inStyle = scoped.filter((e) => e.kind === "yt" && !hidden(e) && tasteN(e) > 0 && !likedKeys.has(e.key) && entrySeen(e, views) < SEEN)
      .sort((a, b) => tasteN(b) - tasteN(a) || b.score - a.score).slice(0, 14);
    return {resume, upNext, shorts, spicy, videos, rest, becauseLiked, inStyle};
  }, [scoped, views, ver, results, data, filter, lastAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => (results ? applyOpts(scoped, opts, views, query) : []), [results, scoped, opts, views, query, ver]); // eslint-disable-line react-hooks/exhaustive-deps

  // like YouTube: the top bar slides away as you scroll down and comes back as soon as you scroll up
  const homeRef = useRef<HTMLDivElement>(null);
  const [barHidden, setBarHidden] = useState(false);
  useEffect(() => {
    const el = homeRef.current!;
    let last = el.scrollTop, acc = 0;
    const on = () => {
      const y = el.scrollTop, d = y - last;
      last = y;
      if (y < 60) { acc = 0; setBarHidden(false); return; }
      acc = Math.sign(d) === Math.sign(acc) ? acc + d : d;
      if (acc > 24) setBarHidden(true);
      else if (acc < -12) setBarHidden(false);
    };
    el.addEventListener("scroll", on, {passive: true});
    return () => el.removeEventListener("scroll", on);
  }, []);

  return (
    <div className="home" ref={homeRef}>
      <header className={`topbar${barHidden && !searching ? " away" : ""}`}>
        {searching ? (
          <div className="searchrow">
            <button className="iconbtn" onClick={() => { setSearching(false); onQuery(""); }} aria-label="Close search"><Icon name="back" /></button>
            <input autoFocus value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search topics, videos, channels" />
            {query && <button className="iconbtn" onClick={() => onQuery("")} aria-label="Clear"><Icon name="close" /></button>}
          </div>
        ) : (
          <div className="barrow">
            <button className="logobtn" onClick={onHome} aria-label="Home"><Logo /></button>
            <span className="grow" />
            <SyncChip onClick={onYou} />
            <button className="iconbtn" onClick={onNews} aria-label="News"><Icon name="news" /></button>
            <button className="iconbtn" onClick={() => setSearching(true)} aria-label="Search"><Icon name="search" /></button>
          </div>
        )}
        <div className="chiprow">
          <button className={`chip small tunechip${nOpts ? " on" : ""}`} onClick={() => setSheet(true)} aria-label="Filters">
            <Icon name="tune" size={18} />{nOpts ? <b>{nOpts}</b> : null}
          </button>
          <Chips data={data} filter={filter} onFilter={onFilter} />
        </div>
        <TopicRow data={data} filter={filter} onFilter={onFilter} />
      </header>

      <main className="homebody">
        {!results && <PipelineBar run={pipe} />}
        {results ? (
          <>
            <div className="resulthead">
              <span>{list.length} result{list.length === 1 ? "" : "s"}</span>
              {(nOpts > 0 || query) && <button className="linkbtn" onClick={() => { onOpts(DEFAULT_OPTS); onQuery(""); setSearching(false); }}>Clear</button>}
            </div>
            <div className="grid">
              {list.map((e) => <VideoCard key={e.key} e={e} views={views} onOpen={(x) => onOpen(x, list, query.trim() ? `“${query.trim()}”` : "Your results")} />)}
            </div>
            {list.length === 0 && <p className="empty">Nothing matches. Try fewer filters{filter.subject !== "all" ? " or All subjects" : ""}.</p>}
          </>
        ) : shelves && (
          <>
            <TasksPanel filter={filter} />
            <Study onSearch={(k) => { onQuery(k); setSearching(true); }} />
            {shelves.resume.length > 0 && (
              <Shelf title="Continue watching">
                {shelves.resume.map((e) => <VideoCard key={e.key} e={e} views={views} onOpen={onOpen} small />)}
              </Shelf>
            )}
            {shelves.upNext.length > 0 && (
              <section className="section">
                <h3>Up next in your syllabus</h3>
                <div className="grid">{shelves.upNext.slice(0, 4).map((e) => <VideoCard key={e.key} e={e} views={views} onOpen={onOpen} />)}</div>
              </section>
            )}
            <Suggest max={3} />
            {shelves.becauseLiked.length > 0 && (
              <Shelf title="Because you liked" icon="heart">
                {shelves.becauseLiked.map((e) => <ShortCard key={e.key} e={e} views={views} onOpen={(x) => onOpen(x, shelves.becauseLiked, "Because you liked")} />)}
              </Shelf>
            )}
            {shelves.inStyle.length > 0 && (
              <Shelf title="🎯 In your YouTube style">
                {shelves.inStyle.map((e) => <ShortCard key={e.key} e={e} views={views} onOpen={(x) => onOpen(x, shelves.inStyle, "In your style")} />)}
              </Shelf>
            )}
            {shelves.shorts.length > 0 && (
              <Shelf title="Shorts" icon="shorts">
                {shelves.shorts.map((e) => <ShortCard key={e.key} e={e} views={views} onOpen={(x) => onOpen(x, shelves.shorts, "Shorts")} />)}
              </Shelf>
            )}
            {shelves.spicy.length > 0 && (
              <Shelf title="Spicy: games, AI, viral builds" icon="fire">
                {shelves.spicy.map((e) => <ShortCard key={e.key} e={e} views={views} onOpen={(x) => onOpen(x, shelves.spicy, "Spicy")} />)}
              </Shelf>
            )}
            {topNews.length > 0 && (
              <section className="section">
                <h3><Icon name="news" size={20} />In the news<button className="linkbtn seeall" onClick={onNews}>See all</button></h3>
                <div className="shelf newsshelf">{topNews.map((r) => <NewsCard key={r.id} r={r} data={data} onOpen={(x) => glance.play(topNews, x)} />)}</div>
              </section>
            )}
            {shelves.upNext.length > 4 && (
              <div className="grid">{shelves.upNext.slice(4).map((e) => <VideoCard key={e.key} e={e} views={views} onOpen={onOpen} />)}</div>
            )}
            {shelves.videos.length > 0 && (
              <Shelf title="Full videos">
                {shelves.videos.map((e) => <VideoCard key={e.key} e={e} views={views} onOpen={onOpen} small />)}
              </Shelf>
            )}
            <section className="section">
              <h3>All topics</h3>
              <div className="grid">{shelves.rest.map((e) => <VideoCard key={e.key} e={e} views={views} onOpen={onOpen} />)}</div>
            </section>
          </>
        )}
      </main>
      {glance.el}
      {sheet && createPortal(<FilterSheet opts={opts} onOpts={onOpts} onClose={() => setSheet(false)} />, document.body)}
    </div>
  );
}

function Shelf({title, icon, children}: {title: string; icon?: string; children: React.ReactNode}) {
  return (
    <section className="section">
      <h3>{icon && <Icon name={icon} size={20} filled />}{title}</h3>
      <div className="shelf">{children}</div>
    </section>
  );
}

export function VideoCard({e, views, onOpen, small}: {e: Entry; views: Views; onOpen: (e: Entry) => void; small?: boolean}) {
  const seen = entrySeen(e, views);
  const meta = [e.by, e.mine ? (e.kind === "video" ? `${e.clips.length} chapters` : "") : fmtViews(e.views), fmtAge(e.published),
    seen >= SEEN ? "Watched" : "", e.trending ? "Trending" : ""].filter(Boolean).join(" · ");
  const c = e.clips[0];
  return (
    <div role="button" tabIndex={0} className={`vcard${small ? " small" : ""}`} onClick={() => onOpen(e)}>
      <div className="thumb">
        {e.thumb && <img src={e.thumb} alt="" loading="lazy" decoding="async" />}
        <span className="len">{fmtLen(e.secs)}</span>
        {e.anim && !e.mine && <span className="flag">3D</span>}
        {seen > 0.02 && <span className="watched"><i style={{width: `${Math.min(100, seen * 100)}%`}} /></span>}
      </div>
      <div className="vinfo">
        <span className={`avatar ${e.subject}`}>{e.mine ? e.subject.toUpperCase()[0] : (e.by[0] || "Y").toUpperCase()}</span>
        <div className="vtext">
          <div className="vtitle">{e.title}</div>
          <div className="vmeta">{meta}</div>
        </div>
        <MenuButton ekey={e.key} item={c.yt ? `yt:${c.yt.id}` : e.kind === "video" ? `video:${c.video}` : `clip:${c.id}`} title={e.title}
          yt={c.yt ? {id: c.yt.id, title: e.title, vertical: e.vertical} : undefined} />
      </div>
    </div>
  );
}

function ShortCard({e, views, onOpen}: {e: Entry; views: Views; onOpen: (e: Entry) => void}) {
  const seen = entrySeen(e, views);
  return (
    <div role="button" tabIndex={0} className="scard" onClick={() => onOpen(e)}>
      <div className="sthumb">
        {e.thumb && <img src={e.thumb} alt="" loading="lazy" decoding="async" />}
        {seen > 0.02 && <span className="watched"><i style={{width: `${Math.min(100, seen * 100)}%`}} /></span>}
        <div className="sover">
          <div className="stitle">{e.title}</div>
          <div className="sviews">{fmtViews(e.views)}</div>
        </div>
        {e.clips[0].yt && <MenuButton className="onthumb" ekey={e.key} item={`yt:${e.clips[0].yt.id}`} title={e.title} yt={{id: e.clips[0].yt.id, title: e.title, vertical: true}} />}
      </div>
    </div>
  );
}

export function FilterSheet({opts, onOpts, onClose}: {opts: Opts; onOpts: (o: Opts) => void; onClose: () => void}) {
  useBack(true, onClose);
  return (
    <div className="sheetbg" onClick={onClose}>
      <div className="bsheet" onClick={(e) => e.stopPropagation()}>
        <div className="bsheethead">
          <h2>Search filters</h2>
          <button className="iconbtn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {OPT_GROUPS.map((g) => (
          <div key={g.key} className="fgroup">
            <div className="flabel">{g.label}</div>
            <div className="fopts">
              {g.options.map(([v, label]) => {
                const on = g.multi ? (opts.features as string[]).includes(v) : opts[g.key] === v;
                return (
                  <button key={v} className={`chip small${on ? " on" : ""}`} onClick={() => {
                    if (g.multi) {
                      const f = opts.features as string[];
                      onOpts({...opts, features: (on ? f.filter((x) => x !== v) : [...f, v]) as Opts["features"]});
                    } else onOpts({...opts, [g.key]: v});
                  }}>{label}</button>
                );
              })}
            </div>
          </div>
        ))}
        <div className="fbtns">
          <button className="chip" onClick={() => onOpts(DEFAULT_OPTS)}>Reset</button>
          <button className="chip on" onClick={onClose}>Show results</button>
        </div>
      </div>
    </div>
  );
}
