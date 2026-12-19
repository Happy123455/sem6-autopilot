// Quick-glance news: each story as a short motion graphic. The article's photo drifts in slowly, a small
// animated scene shows the idea (a building shaking, a slab punching through, walls being 3D-printed,
// money piling up…), and three one-line beats pop in: what happened, how or why, the syllabus idea.
// Each story is read out in the videos' voice (Kokoro am_michael, made on the Mac), with the beats popping in
// as they're spoken. Swipe up for the next story; it moves on by itself when the narration ends (tap to hold).
import {useEffect, useRef, useState} from "react";
import {useBack} from "./screen";
import {Data} from "./model";
import {fmtAge} from "./catalog";
import {macReady, macUrl, openExternal} from "./net";
import type {NewsRow} from "./News";

export const KIND: Record<string, string> = {breakthrough: "Breakthrough", ai: "AI", failure: "Failure", project: "Project", prices: "Prices", code: "Code", other: "News"};
const KIND_EMOJI: Record<string, string> = {breakthrough: "🚀", ai: "🤖", failure: "⚠️", project: "🏗️", prices: "💰", code: "📘", other: "📰"};
export const emojiOf = (r: NewsRow) => r.ai_emoji || KIND_EMOJI[r.ai_kind || "other"] || "📰";
export const imgOf = (r: NewsRow) => (r.img && macReady() ? macUrl(r.img) : r.img_remote) || null;
const SLIDE_MS = 8500;
const audioOf = (r: NewsRow) => (r.audio && macReady() ? macUrl(r.audio) : null);
/** How long a story stays: its narration and a beat of quiet, or a fixed time when there's no narration. */
const slideMs = (r: NewsRow | undefined, muted: boolean) => (r?.audio_dur && !muted && audioOf(r) ? Math.max(4000, r.audio_dur * 1000 + 900) : SLIDE_MS);

/** Small looping motion graphics, one per kind of story (pure SVG + CSS, no libraries). */
export function Scene({name}: {name: string}) {
  const ground = <line x1="10" y1="104" x2="190" y2="104" className="sg" />;
  const s = (() => {
    switch (name) {
      case "quake": return <>
        <g className="a-shake">
          {[0, 1, 2, 3].map((i) => <rect key={i} x="78" y={84 - i * 20} width="44" height="20" className="sb" />)}
          {[0, 1, 2, 3].map((i) => <rect key={`w${i}`} x="86" y={90 - i * 20} width="8" height="8" className="sw" />)}
        </g>
        {[0, 1, 2].map((i) => <path key={i} d={`M${20 + i * 8} 110 q8 -8 16 0 t16 0`} className="sr a-wave" style={{animationDelay: `${i * 0.3}s`}} />)}
        {ground}</>;
      case "collapse": return <>
        <rect x="60" y="56" width="8" height="48" className="sb" /><rect x="132" y="56" width="8" height="48" className="sb" />
        <g className="a-fall"><rect x="52" y="48" width="96" height="8" className="sr" /></g>
        {[0, 1, 2].map((i) => <circle key={i} cx={80 + i * 20} cy="100" r="5" className="sd a-dust" style={{animationDelay: `${0.9 + i * 0.15}s`}} />)}
        {ground}</>;
      case "print3d": return <>
        <line x1="40" y1="24" x2="160" y2="24" className="sl" />
        <g className="a-slide"><rect x="88" y="18" width="24" height="12" className="sa" /><rect x="97" y="30" width="6" height="10" className="sa" /></g>
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x="50" y={96 - i * 8} width="100" height="7" rx="3" className="sb a-layer" style={{animationDelay: `${i * 0.5}s`}} />)}
        {ground}</>;
      case "ai": return <>
        {[[40, 30], [40, 60], [40, 90], [100, 45], [100, 75], [160, 60]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" className="sa a-pulse" style={{animationDelay: `${i * 0.2}s`}} />)}
        {[[40, 30, 100, 45], [40, 60, 100, 45], [40, 60, 100, 75], [40, 90, 100, 75], [40, 30, 100, 75], [100, 45, 160, 60], [100, 75, 160, 60]].map(([a, b, c, d], i) =>
          <line key={i} x1={a} y1={b} x2={c} y2={d} className="sl a-flow" style={{animationDelay: `${i * 0.15}s`}} />)}
        </>;
      case "money": return <>
        {[0, 1, 2, 3, 4, 5].map((i) => <ellipse key={i} cx="80" cy={98 - i * 9} rx="22" ry="6" className="sy a-drop" style={{animationDelay: `${i * 0.35}s`}} />)}
        <text x="132" y="70" className="st a-pop">₹</text>
        <path d="M150 90 L150 40 M140 52 L150 40 L160 52" className="sr a-draw" />
        {ground}</>;
      case "prices": return <>
        {[30, 45, 38, 60, 75].map((h, i) => <rect key={i} x={40 + i * 26} y={104 - h} width="16" height={h} className="sy a-grow" style={{animationDelay: `${i * 0.25}s`}} />)}
        <path d="M40 80 L70 66 L96 72 L122 50 L160 30" className="sr a-draw" />
        {ground}</>;
      case "bridge": return <>
        <path d="M20 80 Q100 20 180 80" className="sl a-draw" />
        <rect x="20" y="78" width="160" height="6" className="sb" />
        {[50, 75, 100, 125, 150].map((x) => <line key={x} x1={x} y1="78" x2={x} y2={80 - (60 - Math.abs(x - 100)) * 0.9 + 8} className="sl" />)}
        <g className="a-drive"><rect x="0" y="70" width="18" height="8" rx="2" className="sa" /></g>
        <rect x="20" y="84" width="8" height="20" className="sb" /><rect x="172" y="84" width="8" height="20" className="sb" />
        {ground}</>;
      case "road": return <>
        <path d="M60 104 L90 30 L110 30 L140 104 Z" className="sb" />
        {[0, 1, 2].map((i) => <rect key={i} x="98" y="40" width="4" height="10" className="sw a-lane" style={{animationDelay: `${i * 0.5}s`}} />)}
        <g className="a-hill"><path d="M10 104 Q40 60 70 104 Z M130 104 Q165 55 195 104 Z" className="sg2" /></g>
        </>;
      case "tank": return <>
        <rect x="70" y="20" width="60" height="44" rx="4" className="sl" />
        <clipPath id="tk"><rect x="72" y="22" width="56" height="40" rx="3" /></clipPath>
        <g clipPath="url(#tk)"><rect x="72" y="22" width="56" height="40" className="sw2 a-fill" /></g>
        {[78, 122].map((x) => <rect key={x} x={x} y="64" width="6" height="40" className="sb" />)}
        <line x1="81" y1="80" x2="125" y2="80" className="sl" />
        {ground}</>;
      case "wall": return <>
        <g className="a-tilt"><path d="M100 104 L100 30 L112 30 L116 104 Z" className="sb" /><rect x="88" y="98" width="44" height="6" className="sb" /></g>
        <path d="M116 30 L190 30 L190 104 L116 104 Z" className="ss" />
        {[45, 65, 85].map((y, i) => <path key={y} d={`M170 ${y} L128 ${y} M136 ${y - 6} L128 ${y} L136 ${y + 6}`} className="sr a-push" style={{animationDelay: `${i * 0.3}s`}} />)}
        {ground}</>;
      case "slab": return <>
        <rect x="30" y="50" width="140" height="10" className="sb" />
        <rect x="94" y="60" width="12" height="44" className="sb" />
        <path d="M100 40 L100 50 M94 44 L100 50 L106 44" className="sr a-push2" />
        <path d="M80 60 L94 50 M120 60 L106 50" className="sr a-crack" />
        {ground}</>;
      case "tower": return <>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x="84" y={92 - i * 12} width="32" height="11" className="sb a-layer" style={{animationDelay: `${i * 0.35}s`}} />)}
        <line x1="150" y1="104" x2="150" y2="12" className="sl" />
        <g className="a-swing" style={{transformOrigin: "150px 14px"}}><line x1="110" y1="14" x2="190" y2="14" className="sl" /><line x1="120" y1="14" x2="120" y2="30" className="sl" /></g>
        {ground}</>;
      case "robot": return <>
        <rect x="40" y="92" width="30" height="12" className="sb" />
        <g className="a-arm" style={{transformOrigin: "55px 92px"}}>
          <line x1="55" y1="92" x2="55" y2="50" className="sa sw4" /><line x1="55" y1="50" x2="100" y2="40" className="sa sw4" /><rect x="96" y="36" width="12" height="8" className="sy" />
        </g>
        {[0, 1, 2].map((i) => <rect key={i} x={120 + i * 18} y="94" width="16" height="10" className="sr2 a-pop" style={{animationDelay: `${0.8 + i * 0.6}s`}} />)}
        {ground}</>;
      case "house": return <>
        <path d="M60 104 L60 60 L100 30 L140 60 L140 104 Z" className="sl a-draw" />
        <rect x="90" y="78" width="20" height="26" className="sl a-draw" />
        <rect x="70" y="66" width="12" height="12" className="sw a-pop" /><rect x="118" y="66" width="12" height="12" className="sw a-pop" />
        {ground}</>;
      case "water": return <>
        <rect x="120" y="30" width="14" height="74" className="sb" />
        {[0, 1, 2].map((i) => <path key={i} d={`M10 ${55 + i * 15} q15 -8 30 0 t30 0 t30 0 t30 0`} className="sw3 a-wave2" style={{animationDelay: `${i * 0.4}s`}} />)}
        {ground}</>;
      case "code": return <>
        <rect x="62" y="16" width="76" height="92" rx="4" className="sl" />
        {[0, 1, 2, 3, 4].map((i) => <line key={i} x1="72" y1={32 + i * 13} x2={72 + (i % 2 ? 40 : 56)} y2={32 + i * 13} className="sa a-type" style={{animationDelay: `${i * 0.3}s`}} />)}
        <path d="M120 88 L128 96 L146 76" className="sg3 a-draw" />
        </>;
      default: return <>
        <g className="a-spin" style={{transformOrigin: "80px 60px"}}><circle cx="80" cy="60" r="22" className="sl" />{[0, 45, 90, 135].map((a) => <line key={a} x1="80" y1="34" x2="80" y2="86" transform={`rotate(${a} 80 60)`} className="sl" />)}</g>
        <g className="a-spin-r" style={{transformOrigin: "126px 70px"}}><circle cx="126" cy="70" r="14" className="sa" /></g>
        </>;
    }
  })();
  return <svg viewBox="0 0 200 120" className={`scene s-${name}`} aria-hidden="true">{s}</svg>;
}

/** Full-screen story player: swipe through stories; each plays as a short motion graphic. */
export function Glance({rows, start, data, onClose, onSeen}: {rows: NewsRow[]; start: number; data: Data; onClose: () => void; onSeen: (r: NewsRow) => void}) {
  useBack(true, onClose);
  const box = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(start);
  const [hold, setHold] = useState(false);
  const [run, setRun] = useState(0); // restarts the animation when a slide comes back
  const [muted, setMuted] = useState(() => localStorage.getItem("glanceMute") === "1");
  const audio = useRef<HTMLAudioElement | null>(null);
  const [voiced, setVoiced] = useState(false); // the narration is actually playing (beats follow it)
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = start * el.clientHeight;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let t = 0;
    const on = () => { clearTimeout(t); t = window.setTimeout(() => { const i = Math.round(el.scrollTop / el.clientHeight); setIdx((o) => (o === i ? o : (setRun((x) => x + 1), i))); }, 120); };
    el.addEventListener("scroll", on, {passive: true});
    return () => el.removeEventListener("scroll", on);
  }, []);
  // the narration of the story on screen
  useEffect(() => {
    const r = rows[idx];
    const a = audio.current || (audio.current = new Audio());
    a.pause();
    setVoiced(false);
    const src = r && !muted ? audioOf(r) : null;
    if (!src) return;
    a.src = src;
    a.currentTime = 0;
    const t = setTimeout(() => { if (!hold) a.play().then(() => setVoiced(true)).catch(() => setVoiced(false)); }, 250); // after the swipe settles
    return () => { clearTimeout(t); a.pause(); };
  }, [idx, run, muted]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const a = audio.current;
    if (!a || !a.src || muted) return;
    if (hold) a.pause();
    else if (a.currentTime > 0 && !a.ended) a.play().catch(() => {});
  }, [hold]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { audio.current?.pause(); audio.current = null; }, []);
  useEffect(() => { localStorage.setItem("glanceMute", muted ? "1" : "0"); }, [muted]);
  // seen after 2 s on screen; on to the next by itself when the narration (or the slide's time) is over
  useEffect(() => {
    const r = rows[idx];
    if (!r) return;
    const seen = setTimeout(() => onSeen(r), 2000);
    const next = hold ? 0 : window.setTimeout(() => {
      const el = box.current;
      if (el && idx < rows.length - 1) el.scrollTo({top: (idx + 1) * el.clientHeight, behavior: "smooth"});
    }, slideMs(r, muted) + 250);
    return () => { clearTimeout(seen); clearTimeout(next); };
  }, [idx, hold, run, muted]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = box.current;
      if (e.key === "Escape") onClose();
      if (el && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); el.scrollBy({top: (e.key === "ArrowDown" ? 1 : -1) * el.clientHeight, behavior: "smooth"}); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="glance">
      <div className="gtop">
        <div className="gbars">{rows.slice(Math.max(0, idx - 3), idx + 4).map((r, i) => {
          const j = Math.max(0, idx - 3) + i;
          return <i key={`${r.id}-${j === idx ? run : 0}`} className={j < idx ? "done" : j === idx ? (hold ? "now held" : "now") : ""} style={j === idx ? {animationDuration: `${slideMs(r, muted) + 250}ms`} : undefined} />;
        })}</div>
        <button className="gclose gmute" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Read aloud: off" : "Read aloud: on"} title={muted ? "Narration off" : "Narration on"}>
          {muted ? "🔇" : "🔊"}
        </button>
        <button className="gclose" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="gscroll" ref={box}>
        {rows.map((r, i) => {
          const near = Math.abs(i - idx) <= 1;
          const img = imgOf(r);
          const t = r.ai_topic ? data.topics.find((x) => x.id === r.ai_topic) : null;
          const m = /^(drcs|ppv)(\d)$/.exec(r.unit || "");
          const unit = data.units.find((u) => (t ? u.subject === t.subject && u.unit === t.unit : m && u.subject === m[1] && u.unit === Number(m[2])));
          const beats = r.ai_beats?.length ? r.ai_beats : [r.ai_note || r.title].filter(Boolean);
          // beats pop in as the narration says them (its start times), else every 1.6 s
          const timed = i === idx && !muted && !!audioOf(r) && (r.audio_starts?.length || 0) >= beats.length;
          const delay = (k: number) => (timed ? 0.25 + r.audio_starts![k] : 0.5 + k * 1.6);
          return (
            <section key={r.id} className={`gslide${i === idx ? " play" : ""}`} onClick={() => setHold((h) => !h)}>
              {near && (
                <div key={i === idx ? run : "x"} className="ginner">
                  {img && <div className="gbg" style={{backgroundImage: `url("${img}")`}} />}
                  <div className="gphoto">
                    {img ? <img src={img} alt="" decoding="async" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} /> : null}
                    <div className="gsceneover"><Scene name={r.ai_scene || "other"} /></div>
                    <span className="gemoji">{emojiOf(r)}</span>
                  </div>
                  <div className="gtext">
                    <div className="gmeta">
                      <span className={`nkind ${r.ai_kind || "other"}`}>{KIND[r.ai_kind || "other"] ?? "News"}</span>
                      <span>{[r.source, fmtAge(r.published)].filter(Boolean).join(" · ")}</span>
                    </div>
                    <h2>{r.title}</h2>
                    <ol className="gbeats">{beats.map((b, k) => <li key={k} style={{animationDelay: `${delay(k)}s`}}>{b}</li>)}</ol>
                    {unit && <div className="nunit"><span className={`dot ${unit.subject}`} />{unit.subjectName} · Unit {unit.unit}{t ? ` · ${t.name}` : ` · ${unit.name}`}</div>}
                    <div className="gbtns">
                      <button className="chip" onClick={(e) => { e.stopPropagation(); openExternal(r.link); }}>Read the article ↗</button>
                      {hold && <span className="gheld">Paused · tap to go on</span>}
                      {i === idx && voiced && !hold && <span className="gvoice" aria-hidden><i /><i /><i /><i /></span>}
                    </div>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
