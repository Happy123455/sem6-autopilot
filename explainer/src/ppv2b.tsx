// PPV Unit 2, scenes 6–9: bar bending schedule, earthwork for the road and canal, road layers and
// culvert, recap. Same plot; the access road runs down the right side, the canal crosses behind.
import React from "react";
import {C, clamp01, lerp, useS, Tx, Chip} from "./kit";
import {World, rig, projector, Tag, Ov, V3, BoxB, Rod} from "./k3";
import {Ask, Say, Sheet} from "./ppvw";
import {RD, CANAL, CANAL_HOLE, BAL, CUL, hill, Embank, Pavement, Canal, Heap, Culvert, LAYERS} from "./ppv2w";
import {Bg2, L2, YCAM, BAR, Trestles} from "./ppv2a";

/* ---------- 6 · Bar bending schedule ---------- */

const SROWS = [
  ["Beam bottom", "⌐ ¬", "16", "3", "4.38 m"],
  ["Slab, cranked", "_/‾\\_", "10", "24", "5.12 m"],
  ["Stirrup", "▭", "8", "21", "1.06 m"],
];

// 2D drawings on one card: bend, hook, crank, stirrup.
const BendCard: React.FC<{stage: number; o: number}> = ({stage, o}) => {
  const {pi} = useS();
  if (o <= 0.01) return null;
  const s = (k: number) => clamp01(1 - Math.abs(stage - k) * 3);
  return (
    <g opacity={o}>
      <rect x={98} y={270} width={900} height={440} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
      {/* A: a 90° bend: the drawing's outside lengths vs the real centre line */}
      <g opacity={s(0)}>
        <Tx x={128} y={314} s={20} f="mono" c={C.blue}>ONE BEND, SEEN UP CLOSE</Tx>
        <path d="M200,420 L560,420 Q620,420 620,480 L620,660" fill="none" stroke={C.steel} strokeWidth={34} strokeOpacity={0.35} />
        <path d="M200,403 L637,403 L637,660" fill="none" stroke={C.load} strokeWidth={4} strokeDasharray="12 8" />
        <path d="M200,420 L560,420 Q620,420 620,480 L620,660" fill="none" stroke={C.good} strokeWidth={5} opacity={pi(2, 0.45)} />
        <Tx x={420} y={385} s={22} a="middle" c={C.load} w={600}>drawing: the outside</Tx>
        <Tx x={600} y={560} s={22} a="end" c={C.good} w={600} o={pi(2, 0.45)}>real bar: through the middle</Tx>
        <circle cx={637} cy={403} r={14} fill="none" stroke={C.load} strokeWidth={3} opacity={pi(2, 0.7)} />
        <Tx x={680} y={440} s={24} c={C.ink} w={600} o={pi(2, 0.7)}>cuts the corner</Tx>
        <Tx x={680} y={474} s={24} c={C.ink} w={600} o={pi(2, 0.7)}>→ shorter</Tx>
        <g opacity={pi(3, 0.45)}>
          <Chip x={690} y={560} a="start" t="45° → − a little" c={C.good} s={22} />
          <Chip x={690} y={615} a="start" t="90° → − more" c={C.good} s={22} o={pi(3, 0.6)} />
          <Chip x={690} y={670} a="start" t="135° → − more still" c={C.good} s={22} o={pi(3, 0.75)} />
        </g>
      </g>
      {/* B: a hook */}
      <g opacity={s(1)}>
        <Tx x={128} y={314} s={20} f="mono" c={C.blue}>A HOOK</Tx>
        <path d="M200,480 L640,480 A60,60 0 1 1 640,600 L590,600" fill="none" stroke={C.steel} strokeWidth={14} />
        <path d="M640,480 A60,60 0 1 1 640,600 L590,600" fill="none" stroke={C.good} strokeWidth={6} opacity={pi(4, 0.4)} />
        <Tx x={420} y={440} s={24} a="middle" c={C.ink} w={600}>the end curls round to grip the concrete</Tx>
        <Tx x={800} y={650} s={28} a="middle" c={C.good} w={700} o={pi(4, 0.6)}>+ add it</Tx>
      </g>
      {/* C: a crank */}
      <g opacity={s(2)}>
        <Tx x={128} y={314} s={20} f="mono" c={C.blue}>A CRANK</Tx>
        <path d="M180,640 L420,640 L540,500 L900,500" fill="none" stroke={C.steel} strokeWidth={14} />
        <path d="M420,640 L540,640" fill="none" stroke={C.load} strokeWidth={4} strokeDasharray="10 8" />
        <path d="M420,640 L540,500" fill="none" stroke={C.good} strokeWidth={6} opacity={pi(5, 0.35)} />
        <Tx x={480} y={685} s={22} a="middle" c={C.load} w={600}>flat run</Tx>
        <Tx x={560} y={590} s={22} c={C.good} w={600} o={pi(5, 0.35)}>slant: longer</Tx>
        <Tx x={800} y={650} s={28} a="middle" c={C.good} w={700} o={pi(5, 0.6)}>+ add the extra</Tx>
      </g>
      {/* D: the rule, and a stirrup */}
      <g opacity={s(3)}>
        <Tx x={128} y={314} s={20} f="mono" c={C.accent}>CUTTING LENGTH</Tx>
        <Tx x={128} y={380} s={34} f="head" w={700}>straight + hooks + cranks − bends</Tx>
        <g opacity={pi(6, 0.55)}>
          <rect x={200} y={450} width={170} height={210} rx={16} fill="none" stroke={C.steel} strokeWidth={12} />
          <path d="M200,480 L250,430 M230,450 L280,400" fill="none" stroke={C.steel} strokeWidth={10} />
          <Tx x={430} y={520} s={26} c={C.ink} w={600}>Stirrup: its loop</Tx>
          <Tx x={430} y={565} s={26} c={C.good} w={600}>− its bends, + two hooks</Tx>
        </g>
      </g>
    </g>
  );
};

export const P2BBS: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...YCAM}, {t: at(0, 0), d: 60, pos: [6.2, 3.4, 12.4], look: [3.8, 0.6, 5.6], fov: 34}], f);
  const pr = projector(cam);
  const tip = win(1, 2);
  const cut = span(1, 0.45, 0.8);
  const stage = f < at(4, 0) ? 0 : f < at(5, 0) ? lerp(0, 1, clamp01((f - at(4, 0)) / 12)) : f < at(6, 0) ? 1 + clamp01((f - at(5, 0)) / 12) : 2 + clamp01((f - at(6, 0)) / 12);
  const card = pi(2, 0.05) * (1 - pi(6, 0.75));
  const sheet = win(0, 1) + pi(6, 0.75);
  const bars: number[] = [5.0, 5.2, 5.4, 5.6];
  return (
    <>
      <World cam={cam} sh={14} gy={-1.6}>
        <Bg2 family={0} />
        <Trestles />
        {bars.map((z, i) => (
          <group key={z}>
            <Rod a={[BAR.x0, BAR.y, z]} b={[BAR.x1, BAR.y, z]} r={0.035} c={C.steel} />
            <Rod a={[BAR.x0, BAR.y, z]} b={[BAR.x0, BAR.y + 0.35, z]} r={0.035} c={C.steel} />
            {tip > 0.01 && cut < 0.99 ? <Rod a={[BAR.x1, BAR.y, z]} b={[BAR.x1 + 0.35, BAR.y, z]} r={0.04} c={C.load} e={C.load} ei={0.5} o={tip * (1 - cut)} /> : null}
            {cut > 0.01 ? <Rod a={[5.35 + i * 0.05, 0.12 + i * 0.05, 6.0 + i * 0.07]} b={[5.7 + i * 0.05, 0.14 + i * 0.05, 6.1 + i * 0.07]} r={0.04} c={C.load} o={cut} /> : null}
          </group>
        ))}
        {/* scrap bin */}
        <BoxB a={[5.2, 0, 5.8]} b={[5.95, 0.06, 6.5]} c="#4a5568" />
        {[[5.2, 5.25, 5.8, 6.5], [5.9, 5.95, 5.8, 6.5], [5.2, 5.95, 5.8, 5.85], [5.2, 5.95, 6.45, 6.5]].map(([a, b, c, d], i) => <BoxB key={i} a={[a, 0, c]} b={[b, 0.45, d]} c="#4a5568" />)}
      </World>
      <Ov>
        <Sheet x={98} y={270} w={900} title="BAR BENDING SCHEDULE" o={clamp01(sheet)} cols={[{t: "BAR", w: 250}, {t: "SHAPE", w: 160}, {t: "DIA (mm)", w: 140}, {t: "NO.", w: 100}, {t: "CUTTING LENGTH", w: 220, a: "end"}]}
          rows={SROWS.map((r, j) => ({cells: r, o: pi(6, 0.8 + j * 0.05)}))} hlCol={pi(6, 0.8) > 0.5 ? 4 : -1} />
        <Tag at={pr([BAR.x1 + 0.2, BAR.y, 5.6])} t="too long → scrap" c={C.load} dx={-60} dy={-90} o={tip * pi(1, 0.4)} />
        <Tag at={pr([5.55, 0.45, 6.15])} t="scrap bin" c={C.load} dx={-60} dy={60} o={win(1, 2) * pi(1, 0.7)} />
        <BendCard stage={stage} o={card} />
        <L2 sc="bbs" />
      </Ov>
    </>
  );
};

/* ---------- 7 · Earthwork: the ground isn't flat ---------- */

const ECAM = {pos: [31, 13.5, 11] as V3, look: [9.5, -0.5, -11] as V3, fov: 40};
const CCAM = {pos: [-1, 17, -8.5] as V3, look: [-5, -0.6, -25.5] as V3, fov: 38};
const SECZ = [6, 2, -2, -6, -10, -14, -18, -22];
const SLICE = 0.5;

// One road cross-section at z: cut (ground above the road level) or fill (below).
const Section: React.FC<{z: number; o: number; t?: number; c?: string}> = ({z, o, t = 0.08, c}) => {
  if (o <= 0.01) return null;
  const g = hill(z);
  const above = g > RD.FL;
  const lo = above ? RD.FL : g, hi = above ? g : RD.FL;
  return <BoxB a={[RD.x0, lo, z - t / 2]} b={[RD.x1, hi + 0.01, z + t / 2]} c={c ?? (above ? C.load : C.blue)} e={c ?? (above ? C.load : C.blue)} ei={0.35} o={o} edge="#ffffff" cast={false} />;
};

// Cut volume along the corridor as thin slices (for the "this is what we'd miss" view).
const CutBody: React.FC<{o: number; c?: string}> = ({o, c = C.load}) => {
  if (o <= 0.01) return null;
  const out: React.ReactNode[] = [];
  for (let z = -1; z > -22; z -= SLICE) {
    const g = hill(z - SLICE / 2);
    if (g > RD.FL + 0.02) out.push(<BoxB key={z} a={[RD.x0, RD.FL, z - SLICE]} b={[RD.x1, g, z]} c={c} o={o} cast={false} />);
  }
  return <>{out}</>;
};

// Canal cross-section diagram: dug area vs bank area.
const CanalCard: React.FC<{d: number; o: number}> = ({d, o}) => {
  if (o <= 0.01) return null;
  const sx = 60, gy = 470, x0 = 548;
  const bank = (zIn: number, side: number) => {
    const a = x0 + zIn * sx, b = x0 + (zIn + side * CANAL.bankW) * sx;
    const inset = ((CANAL.bankW - CANAL.bankTop) / 2) * sx * side;
    return `M${a},${gy} L${b},${gy} L${b - inset},${gy - CANAL.bankH * sx} L${a + inset},${gy - CANAL.bankH * sx} Z`;
  };
  const spare = 2 * d - 2 * BAL;
  return (
    <g opacity={o}>
      <rect x={98} y={270} width={900} height={330} rx={18} fill={C.panel} fillOpacity={0.95} stroke={C.line} strokeWidth={2} />
      <Tx x={128} y={314} s={20} f="mono" c={C.blue}>CANAL, CROSS-SECTION</Tx>
      <line x1={140} y1={gy} x2={960} y2={gy} stroke={C.dim} strokeWidth={2} />
      <rect x={x0 - sx} y={gy} width={2 * sx} height={d * sx} fill={C.load} fillOpacity={0.45} stroke={C.load} strokeWidth={2} />
      <path d={bank(1.25, 1)} fill={C.good} fillOpacity={0.45} stroke={C.good} strokeWidth={2} />
      <path d={bank(-1.25, -1)} fill={C.good} fillOpacity={0.45} stroke={C.good} strokeWidth={2} />
      <Tx x={x0} y={gy + d * sx + 30} s={20} a="middle" c={C.load} w={600}>dug</Tx>
      <Tx x={x0 + 2.4 * sx} y={gy - 50} s={20} a="middle" c={C.good} w={600}>bank</Tx>
      <Tx x={x0 - 2.4 * sx} y={gy - 50} s={20} a="middle" c={C.good} w={600}>bank</Tx>
      <Tx x={960} y={360} s={26} a="end" w={700} c={Math.abs(spare) < 0.08 ? C.good : C.load}>
        {Math.abs(spare) < 0.08 ? "dug = banks" : spare > 0 ? "dug > banks: haul away" : "dug < banks: buy earth"}
      </Tx>
    </g>
  );
};

export const P2Earth: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...YCAM}, {t: at(0, 0), d: 110, ...ECAM}, {t: at(6, 0), d: 100, ...CCAM}], f);
  const pr = projector(cam);
  const plan = win(0, 6);
  const cf = win(1, 2) * pi(1, 0.25);
  const secs = (k: number) => pi(2, 0.15 + k * 0.08, 14) * (1 - pi(3, 0, 12)) + pi(4, 0, 14) * (1 - pi(6, 0, 14));
  const one = win(3, 4);
  const pair = Math.floor(span(4, 0.3, 0.95) * (SECZ.length - 1) * 0.999);
  const avg = win(4, 5) * pi(4, 0.3);
  const prism = win(5, 6);
  // canal depth: dig to balance (6), too deep then too shallow (7), back to balance (8)
  const d = f < at(7, 0) ? lerp(0.05, BAL, span(6, 0.25, 0.7)) : f < at(8, 0) ? (span(7, 0, 0.45) < 1 ? lerp(BAL, 1.6, span(7, 0.05, 0.3)) : lerp(1.6, 0.55, span(7, 0.55, 0.75))) : lerp(0.55, BAL, span(8, 0.1, 0.45));
  const dug = f >= at(6, 0.2);
  const built = f < at(7, 0) ? clamp01((2 * d) / (2 * BAL)) * pi(6, 0.5, 30) : clamp01((2 * d) / (2 * BAL));
  const spare = Math.max(0, 2 * d - 2 * BAL);
  const short = 1 - built;
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[80, 200]}>
        <Bg2 family={0} holes={dug ? [CANAL_HOLE] : []} hillO={1 - 0.6 * pi(1, 0.1, 20) * (1 - pi(6, 0, 20))} />
        {plan > 0.01 ? (
          <>
            <BoxB a={[RD.x0, 0.02, -40]} b={[RD.x0 + 0.08, 0.06, RD.zs]} c={C.blue} o={plan} cast={false} />
            <BoxB a={[RD.x1 - 0.08, 0.02, -40]} b={[RD.x1, 0.06, RD.zs]} c={C.blue} o={plan} cast={false} />
            {!dug ? <BoxB a={[-40, 0.02, CANAL.z0]} b={[40, 0.05, CANAL.z1]} c={C.water} o={0.5 * plan * pi(0, 0.6)} cast={false} /> : null}
          </>
        ) : null}
        {/* road level, and what's cut or filled */}
        {cf > 0.01 ? <Embank o={0.55 * cf} c={C.blue} /> : null}
        <CutBody o={0.5 * Math.max(cf, one * pi(3, 0.4))} />
        {SECZ.map((z, k) => <Section key={z} z={z} o={secs(k)} />)}
        {one > 0.01 ? <BoxB a={[RD.x0, hill(6), -24]} b={[RD.x1, RD.FL, RD.zs]} c={C.blue} o={0.45 * one} edge={C.blue} cast={false} /> : null}
        {avg > 0.01 && pair >= 0 ? (
          (() => {
            const za = SECZ[pair], zb = SECZ[pair + 1];
            const h = (Math.abs(hill(za) - RD.FL) + Math.abs(hill(zb) - RD.FL)) / 2;
            const up = (hill(za) + hill(zb)) / 2 > RD.FL;
            return <BoxB a={[RD.x0, up ? RD.FL : RD.FL - h, zb]} b={[RD.x1, up ? RD.FL + h : RD.FL, za]} c={C.accent} o={0.55 * avg} edge={C.accent} cast={false} />;
          })()
        ) : null}
        {prism > 0.01 ? <Section z={-10} o={prism * pi(5, 0.3)} c={C.accent} t={0.16} /> : null}
        {dug ? <Canal d={Math.max(0.05, d)} built={built} ghost={f >= at(7, 0) ? 1 : 0} water={pi(8, 0.6, 40)} /> : null}
        {dug ? <Heap k={spare} /> : null}
      </World>
      <Ov>
        <Tag at={pr([RD.x1, 0.05, 2])} t="access road" c={C.blue} dx={60} dy={-60} o={win(0, 1) * pi(0, 0.3)} />
        <Tag at={pr([0, 0.05, CANAL.zc])} t="canal" c={C.water} dx={-60} dy={-60} o={win(0, 1) * pi(0, 0.6)} />
        <Tag at={pr([11.5, hill(-11), -11])} t="higher than the road → cut" c={C.load} dx={-60} dy={-110} o={cf * pi(1, 0.3)} />
        <Tag at={pr([11.5, RD.FL, 4])} t="lower → fill" c={C.blue} dx={60} dy={60} o={cf * pi(1, 0.6)} />
        <Tag at={pr([RD.x1, hill(-10), -10])} t="a section: find its area" c={C.ink} dx={60} dy={-70} o={win(2, 3) * pi(2, 0.6)} />
        <Tag at={pr([11.5, hill(-11), -11])} t="never counted" c={C.load} dx={-60} dy={-110} o={one * pi(3, 0.5)} />
        <Say o={win(4, 5) * pi(4, 0.25)} head="AVERAGE END AREA" lines={["Average two sections,", "× the distance between them."]} y={270} />
        <Tag at={pr([RD.x1, hill(-10), -10])} t="middle section: extra weight" c={C.accent} dx={60} dy={-70} o={prism * pi(5, 0.4)} />
        <Say o={prism * pi(5, 0.6)} head="PRISMOIDAL" lines={["Curved ground: the middle", "section counts for more."]} y={270} />
        <CanalCard d={Math.max(0.05, d)} o={win(6) * pi(6, 0.4) * (1 - pi(8, 0.7))} />
        <Tag at={pr([-4, 1.0, -21])} t="spare earth: haul away" c={C.load} dx={-60} dy={-80} o={clamp01(spare * 3) * win(7, 8)} />
        <Tag at={pr([-4, 0.6, CANAL.z1 + 1.4])} t="missing bank: buy earth" c={C.load} dx={-60} dy={110} o={clamp01(short * 3) * win(7, 8) * pi(7, 0.6)} />
        <Say o={pi(8, 0.7)} head="BALANCING DEPTH" lines={["Earth dug = earth in the banks.", "Nothing to haul, nothing to buy."]} c={C.good} y={270} />
        <L2 sc="earth" />
      </Ov>
    </>
  );
};

/* ---------- 8 · Road layers and the culvert ---------- */

const RCAM = {pos: [21, 4.2, 0.5] as V3, look: [11.5, 0.7, -7.5] as V3, fov: 36};
const CULCAM = {pos: [19.5, 4.6, -17.5] as V3, look: [11.5, -0.4, -26] as V3, fov: 40};

export const P2Road: React.FC = () => {
  const {f, at, pi, span, win} = useS();
  const cam = rig([{t: 0, ...CCAM}, {t: at(0, 0), d: 100, ...RCAM}, {t: at(2, 0), d: 100, ...CULCAM}], f);
  const pr = projector(cam);
  const cut = pi(0, 0, 30);
  const k = [span(0, 0.2, 0.45), span(0, 0.4, 0.65), span(0, 0.6, 0.85)];
  const ex = pi(0, 0.85, 30) * (1 - pi(2, 0, 30));
  const reveal = pi(2, 0, 25) * (1 - pi(3, 0.7, 30));
  const wnd: [number, number] = f < at(2, 0) ? [-9, -5] : [CANAL.z0 - 0.3, CANAL.z1 + 0.3];
  const yL = (i: number) => RD.FL + LAYERS.slice(1, i + 1).reduce((a, l) => a + l.t, 0);
  return (
    <>
      <World cam={cam} sh={20} gy={-1.6} fog={[80, 200]}>
        <Bg2 family={0} holes={[CANAL_HOLE]} hillCut={cut} />
        <Embank c={C.soil} />
        <Pavement k={k} ex={f < at(2, 0) ? ex : 0} win={wnd} winO={f < at(2, 0) ? 1 : 1 - reveal} />
        {ex > 0.01 ? <BoxB a={[RD.x0, yL(2) + ex * 1.65 - 0.03, -9]} b={[RD.x1, yL(2) + ex * 1.65 - 0.005, -5]} c="#e07b39" e="#e07b39" ei={0.4} o={pi(1, 0.45) * ex} cast={false} /> : null}
        <Canal d={BAL} water={1} />
        <Culvert d={BAL} walls={pi(2, 0.35)} slab={pi(2, 0.55)} wings={pi(2, 0.75)} c={reveal > 0.2 ? "#c4d0e1" : "#a9b6c9"} />
      </World>
      <Ov>
        {LAYERS.map((L, i) => (
          <Tag key={L.k} at={pr([RD.x1, i === 0 ? RD.FL - 0.1 : yL(i) - L.t / 2 + ex * (i * 0.55), -7])} t={L.k} c={i === 3 ? C.ink : C.blue} dx={70} dy={-30 + (i - 1.5) * 10} o={win(0, 2) * pi(0, 0.86 + i * 0.03)} />
        ))}
        <Say o={win(1, 2) * pi(1, 0.05)} head="EACH LAYER" lines={["Area × thickness.", "Bitumen coats between them: by area, like paint."]} y={270} />
        <Tag at={pr([RD.x0, -BAL / 2, CANAL.z0 + 0.3])} t="side walls" c={C.blue} dx={-60} dy={70} o={reveal * pi(2, 0.4) * (1 - pi(3, 0))} />
        <Tag at={pr([(CUL.x0 + CUL.x1) / 2, RD.FL, CANAL.zc])} t="slab on top" c={C.blue} dx={-60} dy={-80} o={reveal * pi(2, 0.6) * (1 - pi(3, 0))} />
        <Tag at={pr([CUL.x1 + 0.9, 0.2, CANAL.z1 + 0.7])} t="wing walls guide the flow" c={C.blue} dx={-60} dy={90} o={reveal * pi(2, 0.8) * (1 - pi(3, 0))} />
        <Say o={pi(3, 0.15)} head="NOTHING NEW" lines={["Walls and slabs again,", "measured just like the house."]} c={C.good} y={270} />
        <L2 sc="road" />
      </Ov>
    </>
  );
};

/* ---------- 9 · Recap ---------- */

const RC: {i: number; title: string; lines: string[]}[] = [
  {i: 1, title: "FOOTING", lines: ["Dig, bed, footing, column, backfill", "Sloped part: V = h/3 (A₁ + A₂ + √(A₁A₂))", "Backfill = excavation − everything buried"]},
  {i: 2, title: "JOINTS", lines: ["Count each piece once", "Slab: full · beam: below the slab, face to face", "Column: up to the slab's underside"]},
  {i: 3, title: "STAIR AND LINTEL", lines: ["Waist slab along the slope · step = ½ × rise × tread", "Lintel = opening + bearing each end (≈ 150 mm)"]},
  {i: 4, title: "STEEL AND BBS", lines: ["Weight = d²/162 kg per m (d in mm)", "Bends: 45° 1d · 90° 2d · 135° 3d (subtract)", "Hook ≈ 9d (add) · crank + 0.42 × its height"]},
  {i: 5, title: "EARTHWORK", lines: ["Average end area: (A₁ + A₂)/2 × L", "Prismoidal: L/6 × (A₁ + 4Aₘ + A₂)", "Balancing depth: earth dug = earth in banks"]},
];

export const P2Recap: React.FC = () => {
  const {f, pi} = useS();
  const cam = rig([{t: 0, pos: [27, 15, 23], look: [5, 0.5, -8], fov: 38}], f, -0.0001);
  const q1 = pi(6, 0) * (1 - pi(9, 0));
  const q2 = pi(9, 0);
  return (
    <>
      <World cam={cam} sh={26} gy={-1.6} fog={[80, 200]}>
        <Bg2 holes={[CANAL_HOLE]} hillCut={1} />
        <Embank c={C.soil} />
        <Pavement />
        <Canal d={BAL} water={1} />
        <Culvert d={BAL} />
      </World>
      <Ov>
        {RC.map((c, k) => {
          const o = pi(c.i, 0, 16) * (1 - pi(k === RC.length - 1 ? 6 : c.i + 1, 0, 12));
          if (o <= 0.01) return null;
          return (
            <g key={c.title} opacity={o}>
              <rect x={98} y={270} width={1000} height={110 + c.lines.length * 60} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
              <Tx x={128} y={314} s={20} f="mono" c={C.blue}>{c.title}</Tx>
              {c.lines.map((l, j) => <Tx key={l} x={128} y={370 + j * 60} s={j === 0 ? 32 : 26} f={j === 0 ? "head" : "mono"} w={600} c={j === 0 ? C.ink : C.accent} o={pi(c.i, 0.1 + j * 0.15)}>{l}</Tx>)}
            </g>
          );
        })}
        {q1 > 0.01 ? (
          <g opacity={q1}>
            <Ask q="BBS: do bends add length, or take it away?" o={1} w={1000} />
            <Say o={pi(8, 0.05)} y={440} w={1000} head="ANSWER" lines={["They take it away. Hooks add."]} c={C.good} />
          </g>
        ) : null}
        {q2 > 0.01 ? (
          <g opacity={q2}>
            <Ask q="Beam meets slab: who owns the concrete?" o={1} w={1000} />
            <Say o={pi(11, 0.02)} y={440} w={1000} head="ANSWER" lines={["The slab. The beam starts below it."]} c={C.good} />
          </g>
        ) : null}
        <Chip x={1560} y={900} t="Next → Unit 3: specifications and rate analysis" c={C.good} s={22} o={pi(11, 0.5)} />
        <L2 sc="recap" />
      </Ov>
    </>
  );
};

