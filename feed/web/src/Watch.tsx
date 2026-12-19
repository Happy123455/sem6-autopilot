import {MutableRefObject, useEffect, useMemo, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {itemOf, likeOf, setLike, useLikes} from "./likes";
import {thumbSrc} from "./media";
import {Clip, Data, SEEN, Views, clipSeen, fmt} from "./model";
import {Ctx, resumeFrom} from "./recommend";
import {Entry, entrySeen, fmtAge, fmtLen, fmtViews, syllabusOrder} from "./catalog";
import {WatchState} from "./App";
import {playerBox} from "./youtube";
import {Icon} from "./icons";
import {VideoCard} from "./Home";
import {Comments, MenuButton, fmtCount, shareLink} from "./Yt";
import {openExternal} from "./net";
import {ListRef} from "./Library";
import {keyOfClip, useLibrary} from "./libstore";
import {SaveSheet} from "./Yt";

type Props = {
  data: Data; catalog: Entry[]; watch: WatchState; views: Views; ver: number; lastAt: Record<string, Map<number, number>>;
  ctx: MutableRefObject<Ctx>; active: Clip | null; pos: number; endTick: number;
  autoplay: boolean; onAutoplay: (b: boolean) => void;
  onActive: (c: Clip | null) => void; onChapter: (n: number) => void;
  onOpen: (e: Entry, chapter?: number, list?: ListRef, auto?: boolean) => void; onClose: () => void; onSeek: (frac: number) => void;
  muted: boolean; onSound: () => void;
  /** your own videos: the shared <video>'s state, and a tap on it (play / pause; the first tap turns the sound on) */
  paused: boolean; ended: boolean; onTap: () => void;
  /** shrunk to the mini player: the page stays (its countdown and chapters carry on) but isn't shown */
  hidden: boolean;
  /** full screen (App does the work: hides the phone's bars and turns it for a wide video) */
  full: boolean; onFull: (on: boolean) => void;
  /** ⌄, Back or a swipe down: to the mini player (your own videos) */
  onMinimize: () => void;
};

const COUNTDOWN = 5;

function useWide(q = "(min-width: 1100px)") {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => { const mq = matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener("change", f); return () => mq.removeEventListener("change", f); }, [q]);
  return m;
}

/** The watch page, laid out like YouTube's: player, title, channel, actions, comments, then what plays next. */
export function Watch({data, catalog, watch, views, ver, active, pos, endTick, autoplay, onAutoplay, onActive, onChapter, onOpen, onClose, onSeek, muted, onSound, paused, ended, onTap, hidden, full, onFull, onMinimize}: Props) {
  useLikes();
  useLibrary();
  const {entry, chapter, list} = watch;
  const [saving, setSaving] = useState(false);
  const [plOpen, setPlOpen] = useState(false);
  const clip = entry.clips[chapter] ?? entry.clips[0];
  const startAt = useRef<number | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [desc, setDesc] = useState(false);
  const [cmts, setCmts] = useState(false);
  const [note, setNote] = useState("");
  const wide = useWide();
  const page = useRef<HTMLDivElement>(null);

  // play the chapter (resuming a partly watched one, unless you picked a point on the bar)
  useEffect(() => {
    setCount(null);
    const from = startAt.current ?? resumeFrom(clip, views);
    startAt.current = null;
    onActive({...clip, from});
  }, [entry.key, chapter]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setDesc(false); setCmts(false); page.current?.scrollTo({top: 0}); }, [entry.key]);

  // what plays next: the rest of this video's chapters, then the next things in the syllabus
  const upNext = useMemo(() => {
    const out: Entry[] = [];
    const add = (e: Entry | undefined) => { if (e && e.key !== entry.key && !e.vertical && !out.includes(e)) out.push(e); };
    const sorted = [...catalog].sort(syllabusOrder);
    const fresh = (e: Entry) => entrySeen(e, views) < SEEN;
    // another take on the same topic from YouTube
    for (const e of sorted) if (e.kind === "yt" && e.topics.some((t) => entry.topics.includes(t)) && fresh(e)) add(e);
    // a YouTube video: your own explainer on the same topic first, then carry on from there
    if (!entry.mine) for (const e of sorted) if (e.kind === "clip" && e.topics.some((t) => entry.topics.includes(t))) add(e);
    const lastClip = entry.clips[entry.clips.length - 1];
    let at = sorted.findIndex((e) => e.kind === "clip" && e.clips[0].id === lastClip.id);
    if (at < 0) sorted.forEach((e, i) => { if (e.kind === "clip" && e.topics.some((t) => entry.topics.includes(t))) at = i; });
    const after = sorted.filter((e, i) => e.kind === "clip" && i > at && e.subject === entry.subject);
    for (const e of after.filter(fresh)) { add(e); if (out.length >= 10) break; }
    if (out.length < 10) for (const e of sorted.filter((e) => e.kind === "clip" && fresh(e))) { add(e); if (out.length >= 10) break; }
    if (entry.kind !== "video") add(catalog.find((e) => e.kind === "video" && e.clips.some((c) => c.id === clip.id)));
    return out.slice(0, 12);
  }, [entry.key, catalog, ver > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  // playing through a playlist: the next one in it comes first (YouTube plays a playlist on even with Autoplay off)
  const listed = useMemo(() => {
    if (!list) return null;
    const m = new Map(catalog.map((e) => [e.key, e]));
    const entries = list.keys.map((k) => m.get(k)).filter((e): e is Entry => !!e);
    return {entries, at: entries.findIndex((e) => e.key === entry.key)};
  }, [list, catalog, entry.key]);
  const listNext = listed && listed.at >= 0 ? listed.entries[listed.at + 1] : undefined;
  const next = listNext ?? upNext.find((e) => e.kind !== "video");
  const openNext = (e: Entry) => onOpen(e, 0, listNext && e.key === listNext.key ? list : undefined, true); // auto: stays in the mini player if it's there

  // the clip ended: next chapter straight away, or the next video after a short countdown
  const firstTick = useRef(endTick);
  useEffect(() => {
    if (endTick === firstTick.current) return;
    if (chapter < entry.clips.length - 1) { startAt.current = entry.clips[chapter + 1].start; onChapter(chapter + 1); }
    else if ((autoplay || listNext) && next) setCount(COUNTDOWN);
  }, [endTick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (count === null) return;
    if (count <= 0) { setCount(null); if (next) openNext(next); return; }
    const t = setTimeout(() => setCount((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps

  // the whole video on one bar, split into chapters, like YouTube's
  const total = entry.clips.reduce((s, c) => s + (c.end - c.start), 0);
  const playing = active && active.id === clip.id;
  const seekAt = (frac: number) => {
    let t = Math.max(0, Math.min(1, frac)) * total;
    setCount(null);
    for (let k = 0; k < entry.clips.length; k++) {
      const c = entry.clips[k], len = c.end - c.start;
      if (t <= len || k === entry.clips.length - 1) {
        const f = Math.max(0, Math.min(0.999, t / len));
        if (k === chapter) onSeek(f);
        else { startAt.current = c.start + f * len; onChapter(k); }
        return;
      }
      t -= len;
    }
  };
  const before = entry.clips.slice(0, chapter).reduce((s, c) => s + (c.end - c.start), 0);
  const here = playing ? Math.max(0, Math.min(clip.end - clip.start, pos - clip.start)) : 0;
  const now = before + here;

  const unit = data.units.find((u) => u.subject === entry.subject && u.unit === entry.unit);
  const topic = data.topics.find((t) => t.id === clip.topic);
  const seen = entrySeen(entry, views);
  const y = clip.yt;
  const item = entry.kind === "video" ? `video:${clip.video}` : itemOf(clip);
  const v = likeOf(item);
  const title = entry.kind === "video" ? clip.title : entry.title;
  const meta = [entry.mine ? (unit ? `${unit.subjectName} · Unit ${unit.unit}` : "") : fmtViews(entry.views), fmtAge(entry.published),
    entry.mine ? `${Math.round(seen * 100)}% watched` : null].filter(Boolean).join("  ");
  const ytUrl = y ? `https://www.youtube.com/watch?v=${y.id}` : "";

  const pill = (key: string, icon: string, label: string, on: boolean, run: () => void) => (
    <button key={key} className={`apill${on ? " on" : ""}`} onClick={run}><Icon name={icon} filled={on} size={20} /><span>{label}</span></button>
  );

  return (
    <div className="watch" ref={page} style={{...playerBox("watch", null), ...(hidden ? {display: "none"} : null)}}>
      {entry.mine && !hidden && (
        <Controls
          entry={entry} chapter={chapter} total={total} now={now} paused={paused} ended={ended} muted={muted} views={views}
          onTap={onTap} onSound={onSound} onSeekAt={seekAt} onMinimize={onMinimize} autoplay={autoplay} onAutoplay={onAutoplay}
          fs={full} onFs={onFull}
          countdown={count !== null && next ? {n: count, of: COUNTDOWN, next, cancel: () => setCount(null), go: () => { setCount(null); openNext(next); }} : null}
        />
      )}
      <div className="wgrid">
      <div className="wmain">
      <div className="watchspacer" />
      <div className="wbody">
        <button className="wtitlebtn" onClick={() => setDesc(!desc)}>
          <h1 className="wtitle">{title}</h1>
          <span className="wmeta">{meta} <b>{desc ? "Show less" : "...more"}</b></span>
        </button>

        {/* YouTube videos have no countdown over the player (nothing of ours goes on it), so it sits here */}
        {!entry.mine && count !== null && next && (
          <div className="countdown">
            <span>Up next in {count}: <b>{next.title}</b></span>
            <button className="chip small" onClick={() => setCount(null)}>Cancel</button>
            <button className="chip small on" onClick={() => { setCount(null); openNext(next); }}>Play now</button>
          </div>
        )}

        <div className="wchannel">
          <span className={`avatar ${entry.subject}`}>{entry.mine ? entry.subject.toUpperCase()[0] : (entry.by[0] || "Y").toUpperCase()}</span>
          <div className="wchtext">
            <b>{entry.mine ? `${unit?.subjectName ?? entry.subject.toUpperCase()}` : entry.by}</b>
            <span>{entry.mine ? (unit ? `Unit ${unit.unit}: ${unit.name}` : "") : topic?.name ?? ""}</span>
          </div>
          {y?.channelId && <button className="subbtn" onClick={() => openExternal(`https://www.youtube.com/channel/${y.channelId}`)}>Channel</button>}
        </div>

        <div className="actions">
          <div className="apill likepair">
            <button className={v > 0 ? "on" : ""} onClick={() => setLike(item, v > 0 ? 0 : 1)} aria-label="Like">
              <Icon name="like" filled={v > 0} size={20} /><span>{y?.likes ? fmtCount(y.likes + (v > 0 ? 1 : 0)) : "Like"}</span>
            </button>
            <i />
            <button className={v < 0 ? "on" : ""} onClick={() => setLike(item, v < 0 ? 0 : -1)} aria-label="Dislike"><Icon name="dislike" filled={v < 0} size={20} /></button>
          </div>
          {pill("save", "save", "Save", false, () => setSaving(true))}
          {pill("love", "heart", "Love", v === 2, () => setLike(item, v === 2 ? 0 : 2))}
          {pill("best", "fire", "The best", v === 3, () => setLike(item, v === 3 ? 0 : 3))}
          {y && pill("share", "share", note || "Share", false, async () => { const n = await shareLink(ytUrl, title); if (n) { setNote(n); setTimeout(() => setNote(""), 1800); } })}
          {y && pill("yt", "ext", "YouTube", false, () => openExternal(ytUrl))}
          {entry.clips.length > 1 && pill("ch", "list", `${entry.clips.length} chapters`, false, () => document.querySelector(".chapters")?.scrollIntoView({behavior: "smooth", block: "center"}))}
        </div>

        {listed && listed.entries.length > 0 && (
          <div className={`plpanel${plOpen ? " open" : ""}`}>
            <button className="plhead" onClick={() => setPlOpen(!plOpen)}>
              <div>
                <b>{list!.title}</b>
                <span>{listed.at + 1} / {listed.entries.length}{listNext ? ` · Next: ${listNext.title}` : " · Last one"}</span>
              </div>
              <Icon name={plOpen ? "up" : "down"} />
            </button>
            {plOpen && (
              <div className="plitems">
                {listed.entries.map((e, i) => (
                  <button key={e.key} className={`plitem${i === listed.at ? " on" : ""}`} onClick={() => onOpen(e, 0, list)}>
                    <span className="plno">{i === listed.at ? "▶" : i + 1}</span>
                    <span className="plthumb">{e.thumb && <img src={e.thumb} alt="" loading="lazy" decoding="async" />}</span>
                    <span className="pltext"><b>{e.title}</b><small>{e.by}</small></span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {desc && (
          <div className="wdesc">
            <b>{[entry.mine ? null : fmtViews(entry.views), fmtAge(entry.published)].filter(Boolean).join("  ")}</b>
            {topic && <p>Topic: {topic.name}</p>}
            {unit && <p>{unit.subjectName} ({unit.code}) · Unit {unit.unit}: {unit.name}</p>}
            {clip.line && <p className="wline">“{clip.line}”</p>}
            {y?.taste && <p className="mstaste">🎯 Your taste: {y.taste}</p>}
            <p className="vmeta">{Math.round(seen * 100)}% watched · {fmt(total)} long</p>
          </div>
        )}

        {y && (cmts ? (
          <div className="wcomments">
            <div className="wchead"><b>Comments</b><button className="iconbtn" onClick={() => setCmts(false)} aria-label="Close comments"><Icon name="close" /></button></div>
            <Comments vid={y.id} focus={false} />
          </div>
        ) : (
          <button className="cmcard" onClick={() => setCmts(true)}><b>Comments</b><span>Tap to read what people said on YouTube</span></button>
        ))}

        {entry.clips.length > 1 && (
          <section className="chapters">
            <h3>Chapters <span className="vmeta">{chapter + 1} / {entry.clips.length}</span></h3>
            <div className="chlist">
              {entry.clips.map((c, k) => {
                const s = clipSeen(c, views);
                return (
                  <button key={c.id} className={`chapter${k === chapter ? " on" : ""}`} onClick={() => onChapter(k)}>
                    <div className="chthumb">
                      {c.thumb && <img src={thumbSrc(c.thumb)} alt="" loading="lazy" decoding="async" />}
                      <span className="len">{fmtLen(c.end - c.start)}</span>
                      {s > 0.02 && <span className="watched"><i style={{width: `${s * 100}%`}} /></span>}
                    </div>
                    <div className="chtext">
                      <b>{c.parts > 1 ? `${c.title} (${c.part}/${c.parts})` : c.title}</b>
                      <span className="vmeta">{fmt(c.start - entry.clips[0].start)}{s >= SEEN ? " · Watched" : ""}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
      </div>
      <aside className="wside">
        <section className="upnext">
          {wide && (
            <div className="upnexthead">
              <h3>Up next</h3>
              <label className="autoplay">
                Autoplay
                <button className={`toggle${autoplay ? " on" : ""}`} onClick={() => onAutoplay(!autoplay)} aria-pressed={autoplay}><i /></button>
              </label>
            </div>
          )}
          {upNext.map((e) => (wide ? <RowCard key={e.key} e={e} views={views} onOpen={onOpen} /> : <VideoCard key={e.key} e={e} views={views} onOpen={onOpen} />))}
        </section>
      </aside>
      </div>
      {saving && <SaveSheet ekey={entry.kind === "video" ? entry.key : keyOfClip(clip) ?? entry.key} onClose={() => setSaving(false)} />}
    </div>
  );
}

type Countdown = {n: number; of: number; next: Entry; cancel: () => void; go: () => void};

/**
 * YouTube's player controls over your own videos: tap to show them, tap the middle to play / pause, double-tap a side to
 * jump 10 s, a red bar with chapter gaps to scrub, full screen. Never used on YouTube's own player (it has its own).
 */
function Controls({entry, chapter, total, now, paused, ended, muted, views, onTap, onSeekAt, onMinimize, fs, onFs, autoplay, onAutoplay, countdown}: {
  entry: Entry; chapter: number; total: number; now: number; paused: boolean; ended: boolean; muted: boolean; views: Views;
  onTap: () => void; onSound: () => void; onSeekAt: (f: number) => void; onMinimize: () => void;
  fs: boolean; onFs: (on: boolean) => void;
  autoplay: boolean; onAutoplay: (b: boolean) => void; countdown: Countdown | null;
}) {
  const [show, setShow] = useState(true);
  const [drag, setDrag] = useState<number | null>(null);
  const [jump, setJump] = useState<{side: "l" | "r"; n: number} | null>(null);
  // swipes on the video, like YouTube: up = full screen, down = leave full screen (or shrink to the mini player)
  const swipe = useRef<{x: number; y: number; done: boolean} | null>(null);
  const swiped = useRef(0);
  const hideT = useRef(0);
  const lastTap = useRef<{at: number; side: "l" | "r"; shown: boolean} | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  // hide the controls a few seconds after they appear, while playing
  const poke = () => { setShow(true); clearTimeout(hideT.current); hideT.current = window.setTimeout(() => setShow(false), 3000); };
  useEffect(() => {
    clearTimeout(hideT.current);
    if (paused || ended || drag !== null) setShow(true);
    else hideT.current = window.setTimeout(() => setShow(false), 3000);
    return () => clearTimeout(hideT.current);
  }, [paused, ended, drag !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFs = () => onFs(!fs);
  const onDown = (e: React.PointerEvent) => { swipe.current = {x: e.clientX, y: e.clientY, done: false}; };
  const onMove = (e: React.PointerEvent) => {
    const s = swipe.current;
    if (!s || s.done || drag !== null) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dy) < 45 || Math.abs(dy) < Math.abs(dx) * 1.3) return;
    s.done = true;
    swiped.current = Date.now(); // the tap that ends this swipe isn't a tap
    if (dy < 0) { if (!fs) onFs(true); }
    else if (fs) onFs(false);
    else onMinimize();
  };
  const skip = (s: number) => {
    onSeekAt((now + s) / total);
    setJump((j) => ({side: s < 0 ? "l" : "r", n: (j && j.side === (s < 0 ? "l" : "r") ? j.n : 0) + Math.abs(s)}));
    window.setTimeout(() => setJump((j) => (j ? null : j)), 700);
  };

  const tapBg = (e: React.MouseEvent) => {
    if (Date.now() - swiped.current < 400) return;
    if (muted) { onTap(); return; } // the first tap turns the sound on and plays
    const r = e.currentTarget.getBoundingClientRect();
    const side = e.clientX - r.left < r.width / 2 ? "l" : "r";
    const t = Date.now(), lt = lastTap.current;
    if (lt && t - lt.at < 320 && lt.side === side) { // double tap: jump 10 s, like YouTube
      skip(side === "l" ? -10 : 10);
      setShow(lt.shown);
      lastTap.current = {at: t, side, shown: lt.shown};
      return;
    }
    lastTap.current = {at: t, side, shown: show};
    if (show && !paused) { clearTimeout(hideT.current); setShow(false); } else poke();
  };

  const fracAt = (x: number) => { const r = bar.current!.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)); };
  const shownT = drag !== null ? drag * total : now;
  const prog = total ? shownT / total : 0;
  let acc = 0;
  const chTitle = entry.clips.length > 1 ? (() => {
    let t = 0;
    for (const c of entry.clips) { if (shownT < t + (c.end - c.start)) return c.title; t += c.end - c.start; }
    return entry.clips[entry.clips.length - 1].title;
  })() : "";

  return createPortal(
    <div className={`wctl${show ? " show" : ""}${fs ? " fs" : ""}`} style={playerBox("watch", null)} onClick={tapBg}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => { swipe.current = null; }} onPointerCancel={() => { swipe.current = null; }}>
      {jump && <div className={`jump ${jump.side}`}><Icon name={jump.side === "l" ? "back10" : "fwd10"} size={28} /><span>{jump.n} seconds</span></div>}
      {muted && <button className="unmute" onClick={(e) => { e.stopPropagation(); onTap(); }}><Icon name="mute" size={18} />Tap to unmute</button>}
      <div className="ctop" onClick={(e) => e.stopPropagation()}>
        <button className="iconbtn" onClick={() => (fs ? onFs(false) : onMinimize())} aria-label={fs ? "Exit full screen" : "Minimise"}><Icon name="chev" size={28} /></button>
        <span className="grow" />
        <button className={`aptoggle${autoplay ? " on" : ""}`} onClick={() => { onAutoplay(!autoplay); poke(); }} aria-label={`Autoplay ${autoplay ? "on" : "off"}`} aria-pressed={autoplay}>
          <i><Icon name={autoplay ? "play" : "pause"} size={12} /></i>
        </button>
      </div>
      <div className="cmid" onClick={(e) => e.stopPropagation()}>
        <button className="cbtn" onClick={() => { skip(-10); poke(); }} aria-label="Back 10 seconds"><Icon name="back10" size={30} /></button>
        <button className="cbtn big" onClick={() => { onTap(); poke(); }} aria-label={paused || ended ? "Play" : "Pause"}>
          <Icon name={ended ? "replay" : paused ? "play" : "pause"} size={40} />
        </button>
        <button className="cbtn" onClick={() => { skip(10); poke(); }} aria-label="Forward 10 seconds"><Icon name="fwd10" size={30} /></button>
      </div>
      <div className="cbot" onClick={(e) => e.stopPropagation()}>
        <span className="ctime">{fmt(shownT)} / {fmt(total)}{chTitle && <em> · {chTitle}</em>}</span>
        <span className="grow" />
        <button className="iconbtn" onClick={toggleFs} aria-label={fs ? "Exit full screen" : "Full screen"}><Icon name="full" size={22} /></button>
      </div>
      <div className="scrub" ref={bar} onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => { e.stopPropagation(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); setDrag(fracAt(e.clientX)); }}
        onPointerMove={(e) => { if (drag !== null) setDrag(fracAt(e.clientX)); }}
        onPointerUp={(e) => { if (drag !== null) { onSeekAt(fracAt(e.clientX)); setDrag(null); poke(); } }}
        onPointerCancel={() => setDrag(null)}>
        <div className="segs">
          {entry.clips.map((c, k) => {
            const len = c.end - c.start, a = acc; acc += len;
            const fill = Math.max(0, Math.min(1, (shownT - a) / len));
            return (
              <span key={c.id} className="seg" style={{flex: len}}>
                <i className="segseen" style={{width: `${clipSeen(c, views) * 100}%`}} />
                <i className="segnow" style={{width: `${(k < chapter && drag === null ? 1 : fill) * 100}%`}} />
              </span>
            );
          })}
        </div>
        <b className="knob" style={{left: `${prog * 100}%`}} />
      </div>
      {countdown && (
        <div className="cnext" onClick={(e) => e.stopPropagation()}>
          <small>Up next</small>
          <div className="cnrow">
            {countdown.next.thumb && <img src={countdown.next.thumb} alt="" />}
            <div><b>{countdown.next.title}</b><span>{countdown.next.by}</span></div>
          </div>
          <div className="cnbtns">
            <button onClick={countdown.cancel}>Cancel</button>
            <button className="ring" onClick={countdown.go} style={{"--p": `${(1 - countdown.n / countdown.of) * 360}deg`} as React.CSSProperties}><Icon name="play" size={22} /></button>
          </div>
        </div>
      )}
    </div>,
    document.querySelector(".app") ?? document.body,
  );
}

function RowCard({e, views, onOpen}: {e: Entry; views: Views; onOpen: (e: Entry, chapter?: number) => void}) {
  const s = entrySeen(e, views);
  const c = e.clips[0];
  return (
    <div role="button" tabIndex={0} className="rowcard" onClick={() => onOpen(e)}>
      <div className="thumb">
        {e.thumb && <img src={e.thumb} alt="" loading="lazy" decoding="async" />}
        <span className="len">{fmtLen(e.secs)}</span>
        {s > 0.02 && <span className="watched"><i style={{width: `${Math.min(100, s * 100)}%`}} /></span>}
      </div>
      <div className="rowtext">
        <div className="vtitle">{e.title}</div>
        <div className="vmeta">{e.mine ? (e.kind === "video" ? `Full video · ${e.clips.length} chapters` : e.by) : e.by}</div>
        <div className="vmeta">{[e.mine ? null : fmtViews(e.views), fmtAge(e.published)].filter(Boolean).join(" · ")}</div>
      </div>
      <MenuButton ekey={e.key} item={c.yt ? `yt:${c.yt.id}` : e.kind === "video" ? `video:${c.video}` : `clip:${c.id}`} title={e.title}
        yt={c.yt ? {id: c.yt.id, title: e.title, vertical: e.vertical} : undefined} />
    </div>
  );
}
