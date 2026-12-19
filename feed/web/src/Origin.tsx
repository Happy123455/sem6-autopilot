// Where a reel comes from. A small badge on every reel (yours and YouTube's): the subject in the middle, its five
// units around it, and the line to this reel's unit lit up. Tap it, or swipe the reel from left to right, and a
// panel slides in with the subject's mind map: subject → units → topics, the path to this reel's topic lit, and
// the lecture infographics hanging on the topics they covered (tap one to see it full size).
import {useEffect, useMemo, useState} from "react";
import {createPortal} from "react-dom";
import {useBack} from "./screen";
import {getJSON} from "./net";
import {infoSrc} from "./media";
import type {Clip, Data} from "./model";

type Pic = {file: string; subject: string; no: number; title: string; sort: string; time: string; topics: string[]; img: string; img2: string | null};
let picsCache: Pic[] | null = null;
let picsAt = 0;
function usePics() {
  const [pics, setPics] = useState<Pic[] | null>(picsCache);
  useEffect(() => {
    if (picsCache && Date.now() - picsAt < 5 * 60e3) return;
    getJSON<{pics: Pic[]}>("/api/lecture-pics").then((j) => { picsCache = j.pics || []; picsAt = Date.now(); setPics(picsCache); }).catch(() => setPics((p) => p ?? []));
  }, []);
  return pics;
}

/** the little five-unit graph: centre = subject, the reel's unit joined by a bright line */
export function UnitBadge({c, onOpen}: {c: Clip; onOpen: () => void}) {
  const pts = [0, 1, 2, 3, 4].map((k) => {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
    return [17 + 11.5 * Math.cos(a), 17 + 11.5 * Math.sin(a)];
  });
  return (
    <button className={`ubadge ${c.subject}`} onClick={(e) => { e.stopPropagation(); onOpen(); }}
      aria-label={`From ${c.subject.toUpperCase()} unit ${c.unit}. Show where this reel sits in the syllabus`}>
      <svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true">
        {pts.map(([x, y], k) => <line key={k} x1="17" y1="17" x2={x} y2={y} className={k + 1 === c.unit ? "on" : ""} />)}
        {pts.map(([x, y], k) => <circle key={k} cx={x} cy={y} r={k + 1 === c.unit ? 4.2 : 2.6} className={k + 1 === c.unit ? "on" : ""} />)}
        <circle cx="17" cy="17" r="3.6" className="hub" />
        <text x={pts[c.unit - 1]?.[0] ?? 17} y={(pts[c.unit - 1]?.[1] ?? 17) + 2.3}>{c.unit}</text>
      </svg>
    </button>
  );
}

export function OriginPanel({c, data, onClose}: {c: Clip; data: Data; onClose: () => void}) {
  useBack(true, onClose);
  const pics = usePics();
  const [open, setOpen] = useState(c.unit);   // the unit opened in the map (starts at the reel's own)
  const [view, setView] = useState<{list: {src: string; title: string}[]; i: number} | null>(null);
  const units = data.units.filter((u) => u.subject === c.subject).sort((a, b) => a.unit - b.unit);
  const subjName = units[0]?.subjectName ?? c.subject.toUpperCase();
  const topicsOf = (u: number) => data.topics.filter((t) => t.subject === c.subject && t.unit === u).sort((a, b) => a.order - b.order);
  const mine = (pics || []).filter((p) => p.subject === c.subject);
  // each topic's pictures; a lecture is "in" a unit when it covered one of the unit's topics
  const byTopic = useMemo(() => {
    const m = new Map<string, Pic[]>();
    for (const p of mine) for (const t of p.topics) m.set(t, [...(m.get(t) || []), p]);
    return m;
  }, [mine]);
  const unitPics = (u: number) => mine.filter((p) => p.topics.some((t) => data.topics.find((x) => x.id === t)?.unit === u))
    .sort((a, b) => a.sort.localeCompare(b.sort));
  const picList = (ps: Pic[]) => ps.flatMap((p) => [
    {src: p.img, title: `L${String(p.no).padStart(2, "0")} · ${p.title}${p.img2 ? " · Part 1" : ""}`},
    ...(p.img2 ? [{src: p.img2, title: `L${String(p.no).padStart(2, "0")} · ${p.title} · Part 2`}] : []),
  ]);
  const thumbs = (ps: Pic[], big = false) => {
    const list = picList(ps);
    return list.map((x, i) => (
      <button key={x.src} className={`othumb${big ? " big" : ""}`} onClick={() => setView({list, i})} title={x.title}>
        <img src={infoSrc(x.src)} alt="" loading="lazy" decoding="async" />
        {big && <span>{x.title}</span>}
      </button>
    ));
  };
  const where = c.yt ? `YouTube · @${c.yt.channel}` : "Your video";
  const topicName = data.topics.find((t) => t.id === c.topic)?.name;

  // swipe the panel back to the left to close it
  const [sx, setSx] = useState<{x: number; y: number} | null>(null);
  return createPortal(
    <div className="origin-wrap" onClick={onClose}>
      <aside className={`origin ${c.subject}`} onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => setSx({x: e.touches[0].clientX, y: e.touches[0].clientY})}
        onTouchEnd={(e) => {
          if (!sx) return;
          const dx = e.changedTouches[0].clientX - sx.x, dy = e.changedTouches[0].clientY - sx.y;
          setSx(null);
          if (dx < -70 && Math.abs(dx) > 1.5 * Math.abs(dy)) onClose();
        }}>
        <header>
          <small>Where this reel is from · {where}</small>
          <b>{subjName} · Unit {c.unit}{topicName ? ` · ${topicName}` : ""}</b>
          <button className="oclose" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="omap">
          <div className="oroot">{c.subject.toUpperCase()}</div>
          <ul className="ounits">
            {units.map((u) => {
              const here = u.unit === c.unit, isOpen = u.unit === open, n = unitPics(u.unit).length;
              return (
                <li key={u.unit} className={`${here ? "path" : ""}${isOpen ? " open" : ""}`}>
                  <button className="ounit" onClick={() => setOpen(isOpen ? 0 : u.unit)} aria-expanded={isOpen}>
                    <i>{u.unit}</i><span>{u.name}</span>{n > 0 && <em title="infographics">🖼 {n}</em>}<s>{isOpen ? "▾" : "▸"}</s>
                  </button>
                  {isOpen && (
                    <ul className="otopics">
                      {topicsOf(u.unit).map((t) => {
                        const ps = byTopic.get(t.id) || [];
                        return (
                          <li key={t.id} className={t.id === c.topic ? "path" : ""}>
                            <span className="otopic">{t.name}{t.id === c.topic && <b> ← this reel</b>}</span>
                            {ps.length > 0 && <div className="othumbs">{thumbs(ps)}</div>}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        {open > 0 && (
          <section className="ounitpics">
            <h4>Infographics from Unit {open}</h4>
            {pics === null ? <p className="muted">Loading…</p>
              : unitPics(open).length ? <div className="ogrid">{thumbs(unitPics(open), true)}</div>
              : <p className="muted">No lecture infographics for this unit yet.</p>}
          </section>
        )}
      </aside>
      {view && <PicViewer list={view.list} start={view.i} onClose={() => setView(null)} />}
    </div>,
    document.body,
  );
}

/** a picture full size: double-tap (or the button) to zoom in, drag to move around, ‹ › for the others */
function PicViewer({list, start, onClose}: {list: {src: string; title: string}[]; start: number; onClose: () => void}) {
  useBack(true, onClose);
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState(false);
  const [full, setFull] = useState<string | null>(null);
  const thumb = infoSrc(list[i].src), big = infoSrc(list[i].src.replace("&w=900", "&w=0"));
  useEffect(() => {   // the light copy first, the full picture as soon as it has arrived
    setFull(null); setZoom(false);
    const im = new Image();
    im.onload = () => setFull(big);
    im.src = big;
    return () => { im.onload = null; };
  }, [big]);
  return (
    <div className="opv" onClick={(e) => e.stopPropagation()}>
      <div className={`opv-stage${zoom ? " z" : ""}`} onDoubleClick={() => setZoom((z) => !z)}>
        <img src={full || thumb} alt={list[i].title} />
      </div>
      <div className="opv-bar">
        {list.length > 1 && <button onClick={() => setI((i - 1 + list.length) % list.length)} aria-label="Previous">‹</button>}
        <span>{list[i].title}{list.length > 1 ? `  (${i + 1} of ${list.length})` : ""}</span>
        {list.length > 1 && <button onClick={() => setI((i + 1) % list.length)} aria-label="Next">›</button>}
        <button onClick={() => setZoom((z) => !z)} aria-label="Zoom">{zoom ? "−" : "+"}</button>
        <button onClick={onClose} aria-label="Close">✕</button>
      </div>
    </div>
  );
}
