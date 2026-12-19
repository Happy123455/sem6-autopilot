// The README tour: seven short scenes, timed to the narration in public/audio (made by voice.py).
// Every number on screen is real, counted from the app's own database and the hub's recorded step times (19 Dec 2026).
import React, {useEffect, useState} from "react";
import {AbsoluteFill, Easing, Img, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame} from "remotion";
import {Audio, Video} from "@remotion/media";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import timing from "./timing.json";

type Sc = {id: string; dur: number; beats: number[]; ends: number[]; caps: string[]};
export const T = timing as Sc[];
export const total = (t: Sc[]) => t.reduce((a, s) => a + s.dur, 0);

const C = {bg: "#0b1322", panel: "#13203a", line: "#2b3f61", ink: "#eef3fb", dim: "#a3b3cc", blue: "#338ced", orange: "#e76624", aqua: "#00a888",
  yellow: "#ffd166", good: "#3ddc97", bad: "#ff6b7d"};
const HEAD = '"Space Grotesk", sans-serif', BODY = "Inter, sans-serif";
const CL = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
const OUT = Easing.bezier(0.16, 1, 0.3, 1), IO = Easing.bezier(0.65, 0, 0.35, 1), BACK = Easing.bezier(0.34, 1.4, 0.64, 1);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const Ctx = React.createContext<Sc>(T[0]);
/** at(i, x): frame x of the way through sentence i; p(...): 0→1 from there */
const useT = () => {
  const f = useCurrentFrame(), s = React.useContext(Ctx);
  const at = (i: number, x = 0) => s.beats[i] + x * (s.ends[i] - s.beats[i]);
  const p = (i: number, x = 0, d = 20, e = OUT) => interpolate(f, [at(i, x), at(i, x) + d], [0, 1], {...CL, easing: e});
  return {f, s, at, p};
};

const Box: React.FC<{x: number; y: number; w?: number; h?: number; o?: number; s?: number; r?: number; style?: React.CSSProperties; children?: React.ReactNode}> =
  ({x, y, w, h, o = 1, s = 1, r = 0, style, children}) => o <= 0.002 ? null : (
    <div style={{position: "absolute", left: x, top: y, width: w, height: h, opacity: o, transform: `scale(${s}) rotate(${r}deg)`, ...style}}>{children}</div>);
const Card: React.FC<React.ComponentProps<typeof Box>> = ({style, ...q}) =>
  <Box {...q} style={{background: C.panel, border: `2px solid ${C.line}`, borderRadius: 22, boxSizing: "border-box", overflow: "hidden", ...style}} />;
const Txt: React.FC<{x: number; y: number; s?: number; c?: string; o?: number; w?: number; a?: "left" | "center" | "right"; b?: boolean; head?: boolean; children: React.ReactNode}> =
  ({x, y, s = 34, c = C.ink, o = 1, w = 900, a = "left", b, head, children}) => o <= 0.002 ? null : (
    <div style={{position: "absolute", left: a === "center" ? x - w / 2 : a === "right" ? x - w : x, top: y, width: w, textAlign: a, color: c, opacity: o, fontSize: s,
      fontFamily: head ? HEAD : BODY, fontWeight: b || head ? (head ? 700 : 600) : 500, lineHeight: 1.22, letterSpacing: head ? "-0.015em" : 0, fontVariantNumeric: head ? "normal" : "tabular-nums"}}>{children}</div>);
const pop = (p: number) => 0.8 + 0.2 * BACK(p);
const Clip: React.FC<{src: string; from?: number; rate?: number; style?: React.CSSProperties}> = ({src, from = 0, rate = 1, style}) =>
  <Sequence from={Math.round(from)} layout="none"><Video src={staticFile(`clips/${src}.mp4`)} muted loop objectFit="cover" playbackRate={rate} style={{width: "100%", height: "100%", display: "block", ...style}} /></Sequence>;

// ---------- small drawings ----------
const Phone: React.FC<{x: number; y: number; h?: number; o?: number; s?: number; children?: React.ReactNode}> = ({x, y, h = 620, o = 1, s = 1, children}) =>
  <Box x={x} y={y} w={h * 0.49} h={h} o={o} s={s} style={{borderRadius: h * 0.07, border: `${h * 0.014}px solid #3a4f74`, background: "#070c16", overflow: "hidden", boxSizing: "border-box"}}>{children}</Box>;
const Laptop: React.FC<{x: number; y: number; w?: number; o?: number; children?: React.ReactNode}> = ({x, y, w = 820, o = 1, children}) => (
  <Box x={x} y={y} w={w} h={w * 0.63} o={o}>
    <div style={{position: "absolute", left: "6%", width: "88%", height: "88%", borderRadius: 20, border: "9px solid #3a4f74", background: "#070c16", overflow: "hidden", boxSizing: "border-box"}}>{children}</div>
    <div style={{position: "absolute", bottom: "6%", width: "100%", height: "6%", background: "#3a4f74", borderRadius: "4px 4px 26px 26px"}} />
  </Box>);
const Tick: React.FC<{x: number; y: number; r?: number; p: number; no?: boolean}> = ({x, y, r = 24, p, no}) => p <= 0.002 ? null : (
  <svg style={{position: "absolute", left: x - r, top: y - r, transform: `scale(${BACK(p)})`}} width={r * 2} height={r * 2} viewBox="-12 -12 24 24">
    <circle r={12} fill={no ? C.bad : C.good} /><path d={no ? "M-4,-4 L4,4 M4,-4 L-4,4" : "M-5,0 L-1.5,4 L5,-4"} stroke={C.bg} strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>);
const Wave: React.FC<{f: number; n?: number; h?: number; c?: string; live?: number}> = ({f, n = 30, h = 90, c = C.bad, live = 1}) => (
  <div style={{display: "flex", gap: 5, alignItems: "center", justifyContent: "center", height: h}}>
    {Array.from({length: n}, (_, i) => <div key={i} style={{width: 5, borderRadius: 3, background: c,
      height: 8 + (h - 8) * live * Math.abs(Math.sin(i * 1.7 + f * 0.16) * Math.sin(i * 0.61 + f * 0.07))}} />)}
  </div>);

// ---------- 1. intro ----------
const Intro: React.FC = () => {
  const {f, p} = useT();
  const up = p(1, 0, 34, IO), done = p(1, 0.62, 26);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  return <>
    <Txt x={960} y={mix(330, 130, up)} w={1500} a="center" s={mix(112, 78, up)} head o={interpolate(f, [4, 22], [0, 1], CL)}>A semester that<br />mostly runs itself</Txt>
    <Phone x={280} y={420} h={470} o={up} s={mix(0.9, 1, up)}>
      <div style={{paddingTop: 96, textAlign: "center", fontFamily: BODY, color: C.ink, fontSize: 25, fontWeight: 600}}>
        <div style={{width: 24, height: 24, borderRadius: 12, background: C.bad, margin: "0 auto 18px", opacity: 0.55 + 0.45 * Math.sin(f * 0.2)}} />Recording<div style={{height: 34}} /><Wave f={f} n={18} h={110} />
      </div>
    </Phone>
    {days.map((d, i) => { const q = p(1, 0.25 + i * 0.07, 20); return <Card key={d} x={640 + i * 204} y={540} w={184} h={230} o={q} s={pop(q)}>
      <Txt x={92} y={26} w={180} a="center" s={34} b>{d}</Txt>
      <div style={{position: "absolute", left: 26, top: 92, width: 132, height: 6, background: C.line, borderRadius: 3}}><div style={{width: `${done * 100}%`, height: 6, borderRadius: 3, background: C.good}} /></div>
      <Tick x={92} y={160} r={34} p={p(1, 0.62 + i * 0.07, 16)} />
    </Card>; })}
  </>;
};

// ---------- 2. lecture ----------
const STEPS = [{n: "Arrives and is filed", m: 6.3}, {n: "NotebookLM", m: 2.5}, {n: "Short is drawn", m: 12.5}, {n: "YouTube upload", m: 5.4}];
const Lecture: React.FC = () => {
  const {f, p, at} = useT();
  const fly = p(0, 0.02, 40, IO), tt = p(0, 0.3), hit = p(0, 0.55, 16), filed = p(0, 0.82);
  const a = 1 - p(1, -0.05, 16), b = p(1, 0.02) * (1 - p(2, -0.04, 16)), c = p(2, 0.02);
  const cols = ["Mon", "Tue", "Wed", "Thu", "Fri"], rows = 4;
  const outs = [{t: "Infographic", s: "one per 50 minutes"}, {t: "Flashcards", s: "question on one side, answer on the other"}, {t: "Homework", s: "with a deadline that counts down"}, {t: "Exam hints", s: "what the teacher said will be asked"}];
  const T0 = at(2, 0.1), T1 = at(2, 0.8), sum = STEPS.reduce((x, s) => x + s.m, 0);
  const clock = interpolate(f, [T0, T1], [0, 25], {...CL, easing: IO});
  let acc = 0;
  return <>
    <div style={{opacity: a}}>
      <Phone x={170} y={250} h={560}><div style={{paddingTop: 170}}><Wave f={f * (1 - fly)} n={20} h={120} live={1 - fly * 0.6} /></div><Txt x={137} y={350} w={270} a="center" s={28} b>Lecture over</Txt></Phone>
      <Laptop x={720} y={215} w={1020}>
        <div style={{position: "absolute", inset: 34, display: "grid", gridTemplateColumns: `repeat(5,1fr)`, gap: 12, opacity: tt}}>
          {cols.map((d) => <div key={d} style={{color: C.dim, fontFamily: BODY, fontWeight: 600, fontSize: 25, textAlign: "center"}}>{d}</div>)}
          {Array.from({length: rows * 5}, (_, i) => { const on = i === 2; return <div key={i} style={{height: 82, borderRadius: 12, background: on ? `rgba(51,140,237,${0.16 + 0.84 * hit})` : "#1a2a48", color: C.ink,
            fontFamily: BODY, fontWeight: 600, fontSize: 27, display: "flex", alignItems: "center", justifyContent: "center", transform: on ? `scale(${1 + 0.08 * Math.sin(Math.PI * hit)})` : undefined}}>{on ? <span style={{opacity: hit}}>DRCS</span> : ""}</div>; })}
        </div>
      </Laptop>
      <Box x={mix(250, 1120, fly)} y={mix(480, 300, fly) - 180 * Math.sin(Math.PI * fly)} o={fly > 0.01 ? 1 - tt : 0} style={{background: C.bad, borderRadius: 16, padding: "16px 26px", color: C.bg, fontFamily: BODY, fontWeight: 600, fontSize: 28}}>lecture.m4a</Box>
      <Card x={900} y={700} w={660} h={92} o={filed} s={pop(filed)} style={{background: C.bg, borderColor: C.good}}><Txt x={32} y={24} w={620} s={33} b>Filed: DRCS, Wednesday 07:45</Txt></Card>
    </div>
    <div style={{opacity: b}}>
      <Card x={130} y={170} w={1010} h={566} s={pop(p(1, 0.03))} o={p(1, 0.02)} style={{background: "#fff"}}><Img src={staticFile("clips/infographic.jpg")} style={{width: "100%", height: "100%", objectFit: "contain"}} /></Card>
      {outs.map((x, i) => { const q = p(1, [0.2, 0.45, 0.6, 0.78][i]); return <Card key={x.t} x={1190} y={170 + i * 145} w={600} h={126} o={q} s={pop(q)}>
        <Txt x={96} y={20} w={490} s={36} head>{x.t}</Txt><Txt x={96} y={72} w={500} s={23} c={C.dim}>{x.s}</Txt><Tick x={50} y={63} r={22} p={p(1, [0.3, 0.52, 0.67, 0.85][i], 14)} /></Card>; })}
    </div>
    <div style={{opacity: c}}>
      <Phone x={180} y={110} h={740}><Clip src="short" from={at(2)} /></Phone>
      <Txt x={680} y={170} s={128} head w={1100}>{Math.round(clock)} min</Txt>
      <Txt x={684} y={326} s={36} c={C.dim} w={1100}>from class to a Short on YouTube (steps overlap)</Txt>
      {STEPS.map((s, i) => { const x0 = acc; acc += s.m; const g = interpolate(clock / 25 * sum, [x0, x0 + s.m], [0, 1], CL); return <React.Fragment key={s.n}>
        <Box x={684 + (x0 / sum) * 1080} y={446} w={(s.m / sum) * 1080 - 6} h={46} style={{background: "#1a2a48", borderRadius: 8, overflow: "hidden"}}><div style={{width: `${g * 100}%`, height: "100%", background: C.blue}} /></Box>
        <Txt x={720} y={532 + i * 48} s={30} o={0.35 + 0.65 * Math.min(1, g * 4)} w={420}>{s.n}</Txt><Txt x={1290} y={532 + i * 48} s={30} b a="right" w={200} o={0.35 + 0.65 * Math.min(1, g * 4)}>{s.m} min</Txt></React.Fragment>; })}
      <Card x={1380} y={532} w={384} h={186} o={p(2, 0.72)} s={pop(p(2, 0.72))} style={{borderColor: C.good, background: C.bg}}><Txt x={192} y={20} a="center" w={380} s={82} head c={C.good}>0</Txt><Txt x={192} y={126} a="center" w={380} s={27}>times I touched it</Txt></Card>
    </div>
  </>;
};

// ---------- 3. LMS ----------
const SUBJ = ["DRCS", "PPV", "BAD", "BUM", "ES"];
const Lms: React.FC = () => {
  const {p, at} = useT();
  const a = 1 - p(1, -0.04, 16), b = p(1, 0) * (1 - p(2, -0.04, 16)), c = p(2, 0);
  const hand = p(1, 0.02, 60, IO);
  const files = [{n: "Unit 1 slides", k: "new"}, {n: "IS code scan", k: "have it already"}, {n: "Assignment 1", k: "new"}, {n: "Same deck again", k: "duplicate"}];
  return <>
    <div style={{opacity: a}}>
      <Card x={410} y={190} w={1100} h={570}>
        <div style={{height: 76, background: "#1a2a48"}} /><Txt x={36} y={19} s={30} b c={C.dim}>University portal</Txt>
        {[0, 1, 2].map((i) => <div key={i} style={{margin: "34px 40px 0", height: 92, borderRadius: 14, background: i === 1 ? "#1d3256" : "#182643"}} />)}
        <Txt x={80} y={262} s={34} b o={p(0, 0.2)}>New notes were posted</Txt><Txt x={1020} y={265} s={29} c={C.yellow} a="right" o={p(0, 0.5)} w={400} b>9 days ago</Txt>
      </Card>
    </div>
    <div style={{opacity: b}}>
      <svg style={{position: "absolute", left: 130, top: 190}} width={340} height={340} viewBox="-100 -100 200 200">
        <circle r={94} fill={C.panel} stroke={C.line} strokeWidth={4} />{Array.from({length: 12}, (_, i) => <line key={i} y1={-84} y2={-74} stroke={C.dim} strokeWidth={4} transform={`rotate(${i * 30})`} strokeLinecap="round" />)}
        <line y2={-46} stroke={C.ink} strokeWidth={8} strokeLinecap="round" transform={`rotate(${hand * 360})`} /><line y2={-68} stroke={C.yellow} strokeWidth={5} strokeLinecap="round" transform={`rotate(${hand * 4320})`} /><circle r={7} fill={C.ink} />
      </svg>
      <Txt x={300} y={560} a="center" w={480} s={44} head>Every 12 hours</Txt><Txt x={300} y={622} a="center" w={420} s={26} c={C.dim}>Password stays in the Mac's Keychain</Txt>
      {SUBJ.map((s, i) => { const q = p(1, 0.3 + i * 0.07, 16); return <Card key={s} x={600} y={176 + i * 124} w={400} h={104} o={0.35 + 0.65 * q}><Txt x={36} y={29} s={38} head w={250}>{s}</Txt><Tick x={344} y={50} r={24} p={q} /></Card>; })}
      {files.map((x, i) => { const q = p(1, 0.66 + i * 0.07, 18), ok = x.k === "new"; return <Card key={x.n} x={mix(1000, 1110, q)} y={196 + i * 148} w={680} h={122} o={q * (ok ? 1 : 0.6)} style={{borderColor: ok ? C.good : C.line}}>
        <Txt x={104} y={20} s={34} b>{x.n}</Txt><Txt x={104} y={68} s={25} c={C.dim}>{ok ? "new: downloaded" : `${x.k}: skipped`}</Txt><Tick x={54} y={60} p={q} no={!ok} /></Card>; })}
    </div>
    <div style={{opacity: c}}>
      <Card x={230} y={70} w={1460} h={822} s={mix(0.95, 1, c)} style={{borderWidth: 3}}><Clip src="um" from={at(2)} rate={0.74} /></Card>
    </div>
  </>;
};

// ---------- 4. the algorithm ----------
// the real weights in feed/server/youtube.mjs, for a typical good short
const PTS = [{n: "Names the topic", v: 7, m: 9, t: "up to 9"}, {n: "Views", v: 4.8, m: 5.6, t: "1M views = 4.8"}, {n: "3D or animated", v: 2, m: 2, t: "up to 2"}, {n: "Views per day", v: 1.5, m: 1.5, t: "up to 1.5"},
  {n: "Like rate", v: 1, m: 1, t: "4% likes = 1"}, {n: "My taste", v: 2, m: 3, t: "never more than 3"}];
const Algo: React.FC = () => {
  const {f, p, at} = useT();
  const a = 1 - p(2, -0.06, 16), b = p(2, 0) * (1 - p(3, -0.05, 16)), c = p(3, 0);
  const prog = PTS.map((_, i) => p(1, 0.08 + i * 0.145, 22)), score = PTS.reduce((x, q, i) => x + q.v * prog[i], 0);
  const tests = [{t: "Why retaining walls need drain holes", ok: true, w: "Teaches it. Clarity 8 of 10", s: 0.12}, {t: "Solving last year's paper by hand", ok: false, w: "Paper solving, not an explanation", s: 0.42}, {t: "Filling a tooth, step by step", ok: false, w: "Wrong kind of filling", s: 0.7}];
  const N = 320, inN = 152, waitN = 48;                        // 1 dot = 10 shorts: 1,533 in, 482 waiting, 1,203 rejected
  const n = interpolate(f, [at(3, 0.02), at(3, 0.3)], [0, 3228], {...CL, easing: OUT}), split = p(3, 0.4, 34, IO), me = p(3, 0.7);
  return <>
    <div style={{opacity: a}}>
      <Phone x={200} y={120} h={720} s={mix(0.94, 1, p(0))} o={p(0)}><Clip src="tank_tall" /></Phone>
      <Txt x={680} y={360} s={92} head w={1100} o={p(0, 0.25) * (1 - p(1, -0.08, 12))}>My own YouTube,<br />all of it on the syllabus</Txt>
      <Txt x={680} y={120} s={44} head o={p(1, -0.05)} w={700}>What a short scores</Txt><Txt x={1790} y={92} a="right" s={92} head c={C.yellow} o={p(1)} w={400}>{score.toFixed(1)}</Txt>
      {PTS.map((q, i) => <React.Fragment key={q.n}>
        <Txt x={680} y={240 + i * 98} s={32} b o={prog[i]} w={330}>{q.n}</Txt>
        <Box x={1010} y={244 + i * 98} w={780} h={34} o={prog[i]}><div style={{width: `${(q.v / 9) * 64 * prog[i]}%`, height: "100%", background: q.n === "My taste" ? C.orange : C.blue, borderRadius: "0 6px 6px 0"}} /></Box>
        <Txt x={1010 + 780 * 0.64 * (q.v / 9) + 20} y={242 + i * 98} s={27} c={C.dim} o={prog[i]} w={360}>{q.t}</Txt></React.Fragment>)}
    </div>
    <div style={{opacity: b}}>
      <Txt x={960} y={120} a="center" w={1500} s={66} head>Does this really teach it?</Txt>
      {tests.map((t, i) => { const q = p(2, t.s - 0.12), v = p(2, t.s + 0.08, 16); return <Card key={t.t} x={360} y={270 + i * 178} w={1200} h={152} o={q} s={pop(q)} style={{borderColor: v > 0.5 ? (t.ok ? C.good : C.bad) : C.line}}>
        <Txt x={150} y={30} s={40} b w={1020}>{t.t}</Txt><Txt x={150} y={86} s={29} c={C.dim} o={v}>{t.w}</Txt><Tick x={78} y={75} r={34} p={v} no={!t.ok} /></Card>; })}
    </div>
    <div style={{opacity: c}}>
      <Txt x={150} y={110} s={120} head w={700}>{Math.round(n).toLocaleString("en-US")}</Txt><Txt x={156} y={256} s={34} c={C.dim} w={700}>shorts found and scored</Txt>
      <svg style={{position: "absolute", left: 800, top: 120}} width={1000} height={720}>
        {Array.from({length: N}, (_, i) => { const on = i / N < n / 3228 ? 1 : 0, ok = i < inN, wait = !ok && i < inN + waitN;
          const x0 = (i % 20) * 50 + 22, y0 = Math.floor(i / 20) * 44 + 20, j = ok ? i : wait ? i - inN : i - inN - waitN, cols = ok ? 11 : 10;
          const x1 = (ok ? 22 : 592) + (j % cols) * (ok ? 46 : 39), y1 = (ok ? 92 : wait ? 92 : 330) + Math.floor(j / cols) * (ok ? 44 : 25) ;
          return <circle key={i} cx={mix(x0, x1, split)} cy={mix(y0, y1, split)} r={mix(13, ok ? 13 : 8, split)} opacity={on} fill={split < 0.2 ? "#6d83a8" : ok ? C.aqua : wait ? "#6d83a8" : C.orange} />; })}
      </svg>
      <Txt x={822} y={128} s={34} b o={split} w={540}>1,533 in the feed</Txt><Txt x={1392} y={128} s={30} b o={split} w={420}>482 waiting</Txt><Txt x={1392} y={384} s={30} b o={split} w={420}>1,203 rejected</Txt>
      <Card x={150} y={430} w={540} h={290} o={me} s={pop(me)} style={{borderColor: C.yellow, background: C.bg}}><Txt x={40} y={26} s={130} head c={C.yellow} w={460}>73</Txt><Txt x={44} y={196} s={34} w={460}>approved by hand</Txt></Card>
    </div>
  </>;
};

// ---------- 5. learning ----------
const Q = [20.8, 10.4, 12.8, 9.6];                             // % skipped, lowest-scored quarter to highest (500 views)
const Learn: React.FC = () => {
  const {f, p, at} = useT();
  const a = 1 - p(2, -0.04, 16), c = p(2, 0);
  const x = interpolate(f, [at(0), at(2)], [0, 900], CL);
  const gap = p(1, 0.2, 30, IO), wrong = p(1, 0.62, 18), next = p(1, 0.78, 24);
  const row = (every: number) => Array.from({length: 14}, (_, i) => i % every === every - 1);
  const A = row(2), B = row(7);
  return <>
    <div style={{opacity: a}}>
      <Txt x={150} y={110} s={54} head w={1600}>{gap < 0.5 ? "If I watch my own videos: every 2nd card" : "If I skip them: every 7th card"}</Txt>
      {A.map((_, i) => { const own = mix(A[i] ? 1 : 0, B[i] ? 1 : 0, gap); return <Box key={i} x={150 + i * 178 - x * 0.35} y={218} w={154} h={262} o={p(0, i * 0.04)} style={{borderRadius: 18, background: own > 0.5 ? C.orange : "#22365a", opacity: 1}} />; })}
      <Box x={150} y={505} w={26} h={26} o={p(0)} style={{background: C.orange, borderRadius: 7}} /><Txt x={190} y={500} s={28} c={C.dim} w={300} o={p(0)}>my videos</Txt><Box x={390} y={505} w={26} h={26} o={p(0)} style={{background: "#3d5a8c", borderRadius: 7}} /><Txt x={430} y={500} s={28} c={C.dim} w={300} o={p(0)}>YouTube shorts</Txt>
      <Card x={150} y={590} w={760} h={240} o={p(1, 0.48)} s={pop(p(1, 0.48))} style={{borderColor: wrong > 0.5 ? C.bad : C.line}}><Txt x={40} y={34} s={36} b w={680}>What stops a wall from sliding?</Txt>
        <Box x={40} y={118} w={470} h={78} style={{borderRadius: 14, background: wrong > 0.5 ? "rgba(255,107,125,.22)" : "#1a2a48"}}><Txt x={26} y={18} s={31} w={420}>Weep holes</Txt></Box><Tick x={590} y={156} r={32} p={wrong} no /></Card>
      <Box x={930} y={688} o={next} style={{color: C.dim, fontSize: 56, fontFamily: HEAD}}>→</Box>
      <Card x={mix(1120, 1020, next)} y={590} w={760} h={240} o={next} style={{borderColor: C.good}}><Txt x={40} y={34} s={26} c={C.dim} w={600}>Next card</Txt><Txt x={40} y={76} s={40} b w={680}>The shear key, from the second that explains it</Txt></Card>
    </div>
    <div style={{opacity: c}}>
      <Txt x={240} y={90} s={54} head w={1500}>How often I skip, by the score it gave</Txt>
      {[0, 10, 20].map((v) => <React.Fragment key={v}><Box x={330} y={740 - v * 22} w={1260} h={2} style={{background: C.line}} /><Txt x={306} y={722 - v * 22} a="right" w={120} s={28} c={C.dim}>{v}%</Txt></React.Fragment>)}
      {Q.map((v, i) => { const g = p(2, 0.18 + i * 0.1, 26), h = v * 22 * g, hot = i === 0 || i === 3; return <React.Fragment key={i}>
        <Box x={440 + i * 290} y={740 - h} w={150} h={h} style={{background: C.blue, opacity: hot ? 1 : 0.5, borderRadius: "8px 8px 0 0"}} /><Txt x={515 + i * 290} y={740 - h - 62} a="center" w={200} s={44} head o={g}>{Math.round(v)}%</Txt>
        <Txt x={515 + i * 290} y={762} a="center" w={280} s={29} c={C.dim}>{["Lowest scores", "Low", "High", "Highest scores"][i]}</Txt></React.Fragment>; })}
      <Txt x={1590} y={826} a="right" s={24} c={C.dim} w={900}>500 shorts watched, 4 to 19 December</Txt>
    </div>
  </>;
};

// ---------- 6. things made ----------
const Make: React.FC = () => {
  const {p} = useT();
  const cells: [string, string, number][] = [["tank", "3D explainers", 0.04], ["quake", "", 0.1], ["fight", "Songs that solve the sum", 0.42], ["sum1", "Sums, one step at a time", 0.2], ["crossing", "", 0.28], ["game3d", "A wall to defend", 0.72]];
  return <>{cells.map(([src, t, s], i) => { const q = p(1, s - 0.06, 24); return <Card key={src} x={90 + (i % 3) * 590} y={90 + Math.floor(i / 3) * 400} w={560} h={372} o={q} s={pop(q)}>
    <div style={{height: 315}}><Clip src={src} /></div><Txt x={24} y={324} s={27} b w={520}>{t || (src === "quake" ? "Earthquakes, on one building" : "Money, as a village story")}</Txt></Card>; })}
    <Txt x={960} y={400} a="center" w={1500} s={84} head o={p(0) * (1 - p(1, -0.05, 12))}>Some topics need more</Txt></>;
};

// ---------- 7. outro ----------
const Outro: React.FC = () => {
  const {p, at} = useT();
  const l = p(0, 0), m = p(0, 0.35), w = p(0, 0.65), e = p(1, 0.45);
  return <>
    <Laptop x={300} y={mix(170, 130, l)} w={860} o={l}><Clip src="sum1" from={at(0)} /></Laptop>
    <Phone x={1200} y={mix(210, 170, m)} h={480} o={m}><Clip src="short" /></Phone>
    <Box x={1500} y={mix(330, 290, w)} w={210} h={210} o={w} style={{borderRadius: 105, border: "16px solid #3a4f74", background: "#070c16", overflow: "hidden", boxSizing: "border-box"}}><Txt x={89} y={42} a="center" w={170} s={52} head>07:45</Txt><Txt x={89} y={108} a="center" w={170} s={26} c={C.dim}>DRCS</Txt></Box>
    <Txt x={960} y={720} a="center" w={1500} s={88} head o={e}>sem6-autopilot</Txt>
  </>;
};

const SCENES: Record<string, React.FC> = {intro: Intro, lecture: Lecture, lms: Lms, algo: Algo, learn: Learn, make: Make, outro: Outro};
const Caption: React.FC = () => {
  const {f, s} = useT();
  const i = s.beats.findIndex((b, k) => f >= b - 4 && f < (s.beats[k + 1] ?? s.dur + 9) - 4);
  if (i < 0) return null;
  // long sentences are shown in parts, split at punctuation and timed by length
  const parts: string[] = [];
  for (const w of s.caps[i].match(/[^,.?]+[,.?]*/g) || []) { if (parts.length && (parts[parts.length - 1] + w).length < 62) parts[parts.length - 1] += w; else parts.push(w); }
  const tot = parts.join("").length; let t = s.beats[i], cur = parts[0];
  for (const q of parts) { if (f >= t - 4) cur = q; t += (q.length / tot) * (s.ends[i] - s.beats[i]); }
  return <div style={{position: "absolute", left: 0, right: 0, bottom: 46, textAlign: "center"}}><span style={{fontFamily: BODY, fontWeight: 600, fontSize: 40, color: C.ink, background: "rgba(4,8,16,.82)", padding: "12px 28px", borderRadius: 14}}>{cur.trim()}</span></div>;
};
const Scene: React.FC<{s: Sc}> = ({s}) => {
  const f = useCurrentFrame(), Comp = SCENES[s.id];
  const o = interpolate(f, [0, 9, s.dur - 9, s.dur], [s.id === "intro" ? 1 : 0, 1, 1, s.id === "outro" ? 1 : 0], CL);
  return <Ctx.Provider value={s}><AbsoluteFill style={{opacity: o}}><Comp /><Caption /></AbsoluteFill><Audio src={staticFile(`audio/${s.id}.wav`)} /></Ctx.Provider>;
};
export const Tour: React.FC = () => {
  const [h] = useState(() => delayRender("fonts"));
  useEffect(() => { Promise.all(["500 40px Inter", "600 40px Inter", '700 60px "Space Grotesk"'].map((x) => document.fonts.load(x))).finally(() => continueRender(h)); }, [h]);
  let from = 0;
  return <AbsoluteFill style={{background: C.bg}}>{T.map((s) => { const at = from; from += s.dur; return <Sequence key={s.id} from={at} durationInFrames={s.dur}><Scene s={s} /></Sequence>; })}</AbsoluteFill>;
};
