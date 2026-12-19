import React, {createContext, useContext} from "react";
import {AbsoluteFill, Easing, interpolate, staticFile, useCurrentFrame} from "remotion";
import {Audio} from "@remotion/media";

// Blueprint palette shared by every scene.
export const C = {
  bg: "#0b1322", panel: "#101c31", grid: "rgba(120,160,220,0.06)", grid2: "rgba(120,160,220,0.12)",
  ink: "#e9eef6", dim: "#93a4bd", faint: "#56698a", line: "#2a3c58",
  conc: "#3a4a62", concL: "#9fb0c8", steel: "#ff9f43", load: "#ff5d73", soil: "#7a5a3c", soilL: "#b08658",
  water: "#3fa7ff", good: "#3ddc97", accent: "#ffd166", wind: "#7fd1ff", blue: "#4f9dff", purple: "#b18cff", tan: "#c9a26b",
};
export const F = {head: '"Space Grotesk", sans-serif', body: "Inter, sans-serif", mono: '"JetBrains Mono", monospace'};

const CL = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
export const EO = Easing.bezier(0.16, 1, 0.3, 1);
export const IO = Easing.bezier(0.65, 0, 0.35, 1);
export const BACK = Easing.bezier(0.34, 1.56, 0.64, 1);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

type SC = {beats: number[]; ends: number[]; dur: number};
export const SceneCtx = createContext<SC>({beats: [0], ends: [0], dur: 1});

// Timing helpers. at(i, frac) is a frame inside sentence i; pi(i, frac) is 0→1 progress from there.
export const useS = () => {
  const f = useCurrentFrame();
  const {beats: b, ends: e, dur} = useContext(SceneCtx);
  const at = (i: number, frac = 0) => b[i] + frac * (e[i] - b[i]);
  const p = (start: number, d = 18, easing = EO) => interpolate(f, [start, start + d], [0, 1], {...CL, easing});
  const pi = (i: number, frac = 0, d = 18, easing = EO) => p(at(i, frac), d, easing);
  const win = (i: number, j?: number, d = 14) => pi(i, 0, d) * (j === undefined ? 1 : 1 - pi(j, 0, d));
  const span = (i: number, a = 0, z = 1) => interpolate(f, [at(i, a), at(i, z)], [0, 1], CL);
  return {f, b, e, at, p, pi, win, span, dur};
};

type Col = {c?: string; o?: number};

export const Ln: React.FC<{x1: number; y1: number; x2: number; y2: number; p?: number; w?: number; dash?: string} & Col> = ({x1, y1, x2, y2, p = 1, c = C.ink, w = 3, dash, o = 1}) =>
  p <= 0.001 ? null : <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={c} strokeWidth={w} strokeDasharray={dash} opacity={o} strokeLinecap="round" />;

export const Path: React.FC<{d: string; p?: number; w?: number; fill?: string; fo?: number; dash?: string} & Col> = ({d, p = 1, c = C.ink, w = 3, fill = "none", fo = 1, dash, o = 1}) =>
  p <= 0.001 ? null : (
    <path d={d} pathLength={dash ? undefined : 1} stroke={c} strokeWidth={w} fill={fill} fillOpacity={fo} opacity={o}
      strokeDasharray={dash ?? (p < 1 ? "1 1" : undefined)} strokeDashoffset={dash ? undefined : 1 - p} strokeLinejoin="round" strokeLinecap="round" />
  );

export const Arw: React.FC<{x1: number; y1: number; x2: number; y2: number; p?: number; w?: number; hs?: number} & Col> = ({x1, y1, x2, y2, p = 1, c = C.ink, w = 4, hs = 16, o = 1}) => {
  if (p <= 0.001) return null;
  const X = x1 + (x2 - x1) * p, Y = y1 + (y2 - y1) * p;
  const a = Math.atan2(Y - y1, X - x1), L = Math.hypot(X - x1, Y - y1), h = Math.min(hs, L * 0.7);
  return (
    <g opacity={o}>
      <line x1={x1} y1={y1} x2={X - Math.cos(a) * h * 0.7} y2={Y - Math.sin(a) * h * 0.7} stroke={c} strokeWidth={w} strokeLinecap="round" />
      <path d={`M${X},${Y} L${X - Math.cos(a - 0.42) * h},${Y - Math.sin(a - 0.42) * h} L${X - Math.cos(a + 0.42) * h},${Y - Math.sin(a + 0.42) * h} Z`} fill={c} />
    </g>
  );
};

export const Tx: React.FC<{x: number; y: number; s?: number; w?: number; a?: "start" | "middle" | "end"; f?: keyof typeof F; children: React.ReactNode} & Col> = ({x, y, s = 28, c = C.ink, w = 500, a = "start", o = 1, f = "body", children}) =>
  o <= 0.001 ? null : (
    <text x={x} y={y} fontSize={s} fill={c} fontWeight={w} textAnchor={a} opacity={o} fontFamily={F[f]} dominantBaseline="central">{children}</text>
  );

// Group with translate/rotate/scale and opacity. Scale and rotation pivot on (x, y).
export const G: React.FC<{x?: number; y?: number; s?: number; r?: number; o?: number; children: React.ReactNode}> = ({x = 0, y = 0, s = 1, r = 0, o = 1, children}) =>
  o <= 0.001 ? null : <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} opacity={o}>{children}</g>;

// Pops content in around (x, y). Children are drawn relative to (x, y).
export const Pop: React.FC<{x: number; y: number; p: number; children: React.ReactNode}> = ({x, y, p, children}) =>
  p <= 0.001 ? null : <G x={x} y={y} s={0.6 + 0.4 * BACK(clamp01(p))} o={Math.min(1, p * 1.6)}>{children}</G>;

export const tw = (t: string, s: number) => t.length * s * 0.56;
export const Chip: React.FC<{x: number; y: number; t: string; s?: number; a?: "start" | "middle"; fill?: string} & Col> = ({x, y, t, s = 24, c = C.blue, o = 1, a = "middle", fill}) => {
  if (o <= 0.001) return null;
  const w = tw(t, s) * 1.05 + s * 1.4, x0 = a === "middle" ? x - w / 2 : x;
  return (
    <g opacity={o}>
      <rect x={x0} y={y - s * 0.95} width={w} height={s * 1.9} rx={s * 0.95} fill={fill ?? c} fillOpacity={fill ? 1 : 0.14} stroke={c} strokeWidth={2} />
      <Tx x={x0 + w / 2} y={y + 1} s={s} c={fill ? C.bg : c} w={600} a="middle">{t}</Tx>
    </g>
  );
};

export const Card: React.FC<{x: number; y: number; w: number; h: number; o?: number; c?: string; children?: React.ReactNode}> = ({x, y, w, h, o = 1, c = C.line, children}) =>
  o <= 0.001 ? null : (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} rx={18} fill={C.panel} fillOpacity={0.92} stroke={c} strokeWidth={2} />
      {children}
    </g>
  );

// Diagonal hatch fill for soil, ground and fixed supports.
export const Defs: React.FC = () => (
  <defs>
    <pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="14" stroke={C.soilL} strokeWidth="2" strokeOpacity="0.55" />
    </pattern>
    <pattern id="hatchW" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="12" stroke={C.dim} strokeWidth="2" strokeOpacity="0.6" />
    </pattern>
    <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse">
      <circle cx="4" cy="5" r="2" fill={C.soilL} fillOpacity="0.5" />
      <circle cx="13" cy="13" r="1.6" fill={C.soilL} fillOpacity="0.4" />
    </pattern>
    <pattern id="concP" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="6" cy="7" r="1.6" fill={C.concL} fillOpacity="0.35" />
      <circle cx="16" cy="15" r="1.2" fill={C.concL} fillOpacity="0.3" />
    </pattern>
    <radialGradient id="glow">
      <stop offset="0" stopColor={C.accent} stopOpacity="0.9" />
      <stop offset="1" stopColor={C.accent} stopOpacity="0" />
    </radialGradient>
  </defs>
);

// Splits a sentence into caption lines, cutting after punctuation where possible.
const chunks = (s: string, max = 74): string[] => {
  const parts = s.split(/(?<=[.,:;!?])\s+/);
  const out: string[] = [];
  let cur = "";
  for (const part of parts) {
    const next = cur ? cur + " " + part : part;
    if (next.length > max && cur) {
      out.push(cur);
      cur = part;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out.flatMap((c) => {
    if (c.length <= max * 1.2) return [c];
    const words = c.split(" "), res: string[] = [];
    let line = "";
    const n = Math.ceil(c.length / max), target = c.length / n;
    for (const w of words) {
      if (line && line.length + w.length + 1 > target + 6) {
        res.push(line);
        line = w;
      } else line = line ? line + " " + w : w;
    }
    if (line) res.push(line);
    return res;
  });
};

const Caption: React.FC<{caps: string[]}> = ({caps}) => {
  const {f, b, e} = useS();
  let i = -1;
  for (let k = 0; k < b.length; k++) if (f >= b[k] - 4) i = k;
  if (i < 0 || !caps[i] || !caps[i].trim()) return null;
  const cs = chunks(caps[i]);
  const total = cs.reduce((a, c) => a + c.length, 0);
  let acc = 0, idx = 0, start = b[i];
  for (let k = 0; k < cs.length; k++) {
    const s0 = b[i] + ((e[i] - b[i]) * acc) / total;
    if (f >= s0 - 4) {
      idx = k;
      start = s0;
    }
    acc += cs[k].length;
  }
  const o = interpolate(f, [start - 4, start + 4], [0, 1], CL);
  return (
    <div style={{position: "absolute", left: 0, right: 0, bottom: 46, display: "flex", justifyContent: "center"}}>
      <div style={{background: "rgba(4,9,18,0.82)", border: "1px solid rgba(147,164,189,0.18)", color: "#f3f6fb", fontFamily: F.body, fontWeight: 500, fontSize: 36, lineHeight: 1.3, padding: "12px 30px", borderRadius: 16, maxWidth: 1640, textAlign: "center", opacity: o, translate: `0px ${(1 - o) * 8}px`}}>
        {cs[idx]}
      </div>
    </div>
  );
};

const Header: React.FC<{kicker: string; title: string; accent: string}> = ({kicker, title, accent}) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 22], [0, 1], {...CL, easing: EO});
  return (
    <div style={{position: "absolute", left: 96, top: 54, opacity: o, translate: `${(1 - o) * -30}px 0px`}}>
      <div style={{fontFamily: F.mono, fontSize: 22, letterSpacing: "0.14em", color: accent, fontWeight: 500}}>{kicker}</div>
      <div style={{fontFamily: F.head, fontSize: 56, fontWeight: 700, color: C.ink, marginTop: 6, letterSpacing: "-0.01em"}}>{title}</div>
    </div>
  );
};

// One scene: grid background, header, the scene's SVG, caption and narration audio.
export const Stage: React.FC<{kicker?: string; title?: string; audio: string; caps: string[]; accent?: string; html?: boolean; children: React.ReactNode}> = ({kicker, title, audio, caps, accent = C.blue, html = false, children}) => (
  <AbsoluteFill style={{background: C.bg}}>
    <svg width={1920} height={1080} style={{position: "absolute", inset: 0}}>
      <defs>
        <pattern id="g1" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0 H0 V40" fill="none" stroke={C.grid} strokeWidth="1" />
        </pattern>
        <pattern id="g2" width="200" height="200" patternUnits="userSpaceOnUse">
          <path d="M200 0 H0 V200" fill="none" stroke={C.grid2} strokeWidth="1" />
        </pattern>
        <radialGradient id="vig" cx="50%" cy="45%" r="75%">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#g1)" />
      <rect width="1920" height="1080" fill="url(#g2)" />
      <rect width="1920" height="1080" fill="url(#vig)" />
    </svg>
    {html ? <AbsoluteFill>{children}</AbsoluteFill> : null}
    {html && title ? <div style={{position: "absolute", left: 0, top: 0, width: 1920, height: 230, background: `linear-gradient(180deg, ${C.bg}f0 0%, ${C.bg}b0 55%, ${C.bg}00 100%)`}} /> : null}
    {title ? <Header kicker={kicker ?? ""} title={title} accent={accent} /> : null}
    {html ? null : (
      <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{position: "absolute", inset: 0}}>
        <Defs />
        {children}
      </svg>
    )}
    <Caption caps={caps} />
    <Audio src={staticFile(audio)} />
  </AbsoluteFill>
);

// Simple isometric projection: x along the length, z towards the viewer, y up.
export const iso = (ox: number, oy: number, s: number) => (x: number, y: number, z: number): [number, number] => [ox + (x - z) * 0.866 * s, oy + (x + z) * 0.5 * s - y * s];
export const poly = (pts: [number, number][]) => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ") + " Z";
export const fmt = (v: number, d = 0) => v.toFixed(d);
