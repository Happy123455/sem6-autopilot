// PPV Unit 1, scenes 5–8: estimation terms, the wall methods, IS 1200 accuracy and deductions, recap.
import React from "react";
import {C, clamp01, useS, Tx, Chip} from "./kit";
import {World, rig, projector, Tag, Arrow3, Drops, Ov, V3, BoxB, Rod, Hoop, Box, rnd} from "./k3";
import {Dim} from "./u4";
import {Folk} from "./u5w";
import {House, Layer, Street, Neighbour, Hostel, Shed, Bank, Ledger, Ask, Say, Sheet, MixUp, wallBox, HX, HZ, T, PT, FT, PH, BANK, OPS} from "./ppvw";
import {HOME} from "./ppv1a";

const H = 3.6;
const Bg: React.FC = () => (
  <>
    <Street />
    <Neighbour />
    <Hostel />
    <Shed />
  </>
);

/* ---------- 5 · Terms ---------- */

const ADDS: [number, string, string][] = [
  [2, "+ Contingencies", "a small cushion for surprises"],
  [3, "+ Work-charged establishment", "staff hired just for this job"],
  [4, "+ Prime cost item", "money to buy the tiles, once chosen"],
  [5, "+ Provisional sum", "money for wiring not designed yet"],
  [7, "+ Extra lead and lift", "beyond what normal rates include"],
];

export const P1Terms: React.FC = () => {
  const {f, at, pi, win, span} = useS();
  const cam = rig([{t: 0, ...HOME}, {t: at(1, 0), d: 80, pos: [13, 11, 15], look: [1.6, 0.6, -2], fov: 36}, {t: at(6, 0), d: 90, pos: [13, 12, 14], look: [-1.5, 0.8, -6.5], fov: 40}, {t: at(8, 0.2), d: 80, ...HOME}], f);
  const pr = projector(cam);
  const dig = pi(1, 0, 30);
  const haul = span(6, 0.2, 0.95);
  const piles = dig * (1 - haul);
  const pit = pi(1, 0.45);
  // earth carried from the trenches to the bank
  const path = (s: number, i: number): V3 => {
    const a: V3 = [-3 + rnd(i) * 6, 0.3, -3.8 + rnd(i + 50) * 0.6];
    const b: V3 = [BANK.x + (rnd(i + 7) - 0.5) * 2.4, 1.7, BANK.z + (rnd(i + 9) - 0.5) * 1.6];
    return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s + Math.sin(s * Math.PI) * 0.6, a[2] + (b[2] - a[2]) * s];
  };
  const pts: V3[] = haul > 0 && haul < 1 ? Array.from({length: 60}, (_, i) => clamp01((haul * 1.6 - (i / 60) * 0.6) / 1)).filter((s) => s > 0 && s < 1).map((s, i) => path(s, i)) : [];
  const rows = ADDS.filter(([i]) => f >= at(i, 0.2) - 2);
  return (
    <>
      <World cam={cam} sh={20}>
        <Bg />
        <House H={H} ghost={1} o={1 - 0.6 * dig * (1 - pi(8, 0.2))} />
        <Layer w={FT} y0={0.0} y1={0.07} c="#030508" o={dig} />
        {[[-1, 1], [1, 1]].map(([s], i) => (
          <Box key={i} p={[0, 0.25 * piles, s * (HZ + 1.25)]} s={[9, 0.5 * piles + 0.001, 0.8]} c={C.soil} o={piles > 0.02 ? 1 : 0} />
        ))}
        <group position={[2.5, 0, -2.5]}>
          <Hoop r={0.75} y={0.1} t={0.07} c={C.load} e={C.load} ei={0.8} o={pit} />
        </group>
        <BoxB a={[1.95, 0.02, -3.05]} b={[3.05, 0.09, -1.95]} c="#020306" o={pit} cast={false} />
        <Folk p={[3.6, 0, 4.6]} o={pi(3, 0.3)} c={C.blue} />
        <Folk p={[4.3, 0, 5.1]} o={pi(3, 0.45)} c={C.purple} />
        {[0, 1, 2, 3].map((i) => <BoxB key={i} a={[5.6, i * 0.14, 3.6]} b={[6.6, i * 0.14 + 0.12, 4.6]} c="#d8d0c2" o={pi(4, 0.2 + i * 0.05)} />)}
        {[-4, -1.5, 1.5, 4].map((x) => <Rod key={x} a={[x, PH + 0.3, HZ + 0.2]} b={[x, PH + 3.2, HZ + 0.2]} r={0.03} c={C.accent} o={win(5, 6) * 0.9} />)}
        <Rod a={[-4, PH + 3.2, HZ + 0.2]} b={[4, PH + 3.2, HZ + 0.2]} r={0.03} c={C.accent} o={win(5, 6) * 0.9} />
        <Bank k={pi(6, 0, 30)} />
        <Drops pts={pts} r={0.12} c={C.soilL} o={1} />
        <Arrow3 from={[-0.5, 0.25, -3.8]} dir={[BANK.x + 1.8 + 0.5, 0, BANK.z + 3.8]} len={Math.hypot(BANK.x + 2.3, BANK.z + 3.8) * pi(7, 0.05, 30)} c={C.blue} w={0.09} o={win(7, 8)} />
        <Arrow3 from={[BANK.x + 2.4, 0.05, BANK.z + 1.5]} dir={[0, 1, 0]} len={1.6 * pi(7, 0.4, 24)} c={C.accent} w={0.09} o={win(7, 8)} />
      </World>
      <Ov>
        <g opacity={win(0, 2)}>
          <rect x={98} y={270} width={560} height={150} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
          <Tx x={124} y={310} s={20} f="mono" c={C.dim}>ABSTRACT TOTAL</Tx>
          <Tx x={124} y={372} s={44} f="head" w={700}>₹9.6 lakh</Tx>
          <Tx x={630} y={372} s={30} f="head" w={700} a="end" c={C.load} o={pi(0, 0.4)}>… missing?</Tx>
        </g>
        <Tag at={pr([2.5, 0.1, -2.5])} t="old soak pit: on no drawing" dx={70} dy={-90} c={C.load} o={win(1, 2) * pit} />
        {rows.length > 0 && f < at(8, 0.05) ? (
          <g opacity={1 - pi(8, 0, 12)}>
            <rect x={98} y={270} width={820} height={70 + rows.length * 84} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.good} strokeWidth={2.5} />
            <Tx x={124} y={310} s={20} f="mono" c={C.good}>ADDED TO THE ABSTRACT</Tx>
            {rows.map(([i, a, b], k) => (
              <g key={a} opacity={pi(i, 0.2)}>
                <Tx x={124} y={360 + k * 84} s={28} f="head" w={700}>{a}</Tx>
                <Tx x={124} y={394 + k * 84} s={22} c={C.dim}>{b}</Tx>
              </g>
            ))}
          </g>
        ) : null}
        <Tag at={pr([3.9, 1.7, 4.8])} t="supervisor + watchman, for this job" dx={-40} dy={-120} c={C.blue} o={win(3, 4)} />
        <Tag at={pr([6.1, 0.6, 4.1])} t="tiles: not chosen yet" dx={40} dy={-110} c={C.accent} o={win(4, 5)} />
        <Tag at={pr([0, PH + 3.2, HZ + 0.2])} t="wiring: not designed yet" dx={60} dy={-90} c={C.accent} o={win(5, 6)} />
        <Tag at={pr([-3, 0.1, -7.5])} t="lead: how far" dx={-60} dy={70} c={C.blue} o={win(7, 8) * pi(7, 0.2)} />
        <Tag at={pr([BANK.x + 2.4, 1.6, BANK.z + 1.5])} t="lift: how high" dx={70} dy={-60} c={C.accent} o={win(7, 8) * pi(7, 0.5)} />
        <MixUp
          o={pi(8, 0.05)}
          pairs={[
            ["PRIME COST", "Buys a chosen thing, like the tiles", "PROVISIONAL SUM", "Holds money for unplanned work"],
            ["LEAD", "How far the earth is carried", "LIFT", "How high it is raised"],
          ]}
        />
        <Ledger sc="terms" o={1 - pi(8, 0, 12)} />
      </Ov>
    </>
  );
};

/* ---------- 6 · Walls: long wall–short wall and centre line ---------- */

type Ax = {axis: "x" | "z"; c: number};
const LONG: Ax[] = [{axis: "x", c: HZ}, {axis: "x", c: -HZ}];
const SHORT: Ax[] = [{axis: "z", c: -HX}, {axis: "z", c: 0}, {axis: "z", c: HX}];
// A flat strip lying on top of a wall, drawn from u0 to u1 (grown by k).
const Strip: React.FC<{w: Ax; u0: number; u1: number; c: string; o: number; y: number; k?: number; t?: number; dy?: number}> = ({w, u0, u1, c, o, y, k = 1, t = T, dy = 0.06}) => {
  if (o <= 0.01 || k <= 0.01) return null;
  const [a, b] = wallBox(w, u0, u0 + (u1 - u0) * k, y, y + dy, t);
  return <BoxB a={a} b={b} c={c} o={o} e={c} ei={0.35} cast={false} />;
};
const Sq: React.FC<{x0: number; x1: number; z0: number; z1: number; y: number; c: string; o: number}> = ({x0, x1, z0, z1, y, c, o}) =>
  o <= 0.01 ? null : <BoxB a={[x0, y, z0]} b={[x1, y + 0.1, z1]} c={c} o={o} e={c} ei={0.7} cast={false} />;

const TOP = {pos: [2.0, 23, 7.5] as V3, look: [2.0, 0, 0.9] as V3, fov: 34};

export const P1Walls: React.FC = () => {
  const {f, at, pi, win, span} = useS();
  const cam = rig([
    {t: 0, ...HOME},
    {t: at(0, 0.15), d: 80, ...TOP},
    {t: at(8, 0), d: 70, pos: [-4.4, 10.5, 4.4], look: [-4.6, 4.0, 2.4], fov: 30},
    {t: at(9, 0), d: 70, pos: [0.3, 10.5, 4.4], look: [0.1, 4.0, 2.4], fov: 30},
    {t: at(11, 0), d: 80, pos: [17, 9, 21], look: [1.6, 3.6, 0], fov: 38},
  ], f);
  const pr = projector(cam);
  const lift = 3.4 * pi(11, 0.05, 50);
  const yTop = PH + H + lift + 0.02;
  const first = pi(1, 0.1) * (1 - pi(5, 0));
  const grow = span(1, 0.1, 0.8);
  const over = pi(2, 0.15) * (1 - pi(5, 0)) * (0.7 + 0.3 * Math.sin(f * 0.25));
  const lwsw = pi(5, 0.05) * (1 - pi(7, 0));
  const clK = span(7, 0.1, 0.8);
  const cl = pi(7, 0.05);
  const corner = win(8, 9);
  const tee = pi(9, 0.2) * (1 - pi(10, 0.55));
  const yS = yTop + 0.05;
  const half = T / 2;
  return (
    <>
      <World cam={cam} sh={16}>
        <Bg />
        <House H={H} fills={0} plinth={lift > 0.05 ? 0 : 1} lift={lift} />
        {lift > 0.05 ? (
          <>
            <Layer w={PT} y0={lift * 0.5} y1={lift * 0.5 + PH} c="#8b8275" />
            <Layer w={FT} y0={0} y1={0.3} c="#9aa5b5" />
          </>
        ) : null}
        {LONG.map((w, i) => <Strip key={"fl" + i} w={w} u0={-HX - half} u1={HX + half} c={C.blue} o={first} y={yS} k={grow} />)}
        {SHORT.map((w, i) => <Strip key={"fs" + i} w={w} u0={-HZ - half} u1={HZ + half} c={C.blue} o={first} y={yS + 0.07} k={grow} />)}
        {[-HX, 0, HX].flatMap((x) => [-HZ, HZ].map((z) => <Sq key={x + "_" + z} x0={x - half} x1={x + half} z0={z - half} z1={z + half} y={yS + 0.15} c={C.load} o={over} />))}
        {LONG.map((w, i) => <Strip key={"ll" + i} w={w} u0={-HX - half} u1={HX + half} c={C.good} o={lwsw} y={yS} k={span(5, 0.05, 0.4)} />)}
        {SHORT.map((w, i) => <Strip key={"ls" + i} w={w} u0={-HZ + half} u1={HZ - half} c={C.accent} o={lwsw} y={yS} k={span(5, 0.45, 0.8)} />)}
        {LONG.map((w, i) => <Strip key={"cl" + i} w={w} u0={-HX} u1={HX} c={C.accent} o={cl} y={yS + 0.02} t={0.06} k={clK} />)}
        {SHORT.map((w, i) => <Strip key={"cs" + i} w={w} u0={HZ} u1={-HZ} c={C.accent} o={cl} y={yS + 0.02} t={0.06} k={clK} />)}
        {/* corner: centre-line strips a wall wide, with the inside counted twice and the outside missed */}
        <Strip w={LONG[0]} u0={-HX} u1={-HX + 2} c={C.blue} o={0.55 * corner} y={yS + 0.1} />
        <Strip w={SHORT[0]} u0={HZ} u1={HZ - 2} c={C.blue} o={0.55 * corner} y={yS + 0.1} />
        <Sq x0={-HX} x1={-HX + half} z0={HZ - half} z1={HZ} y={yS + 0.2} c={C.load} o={corner * pi(8, 0.15)} />
        <Sq x0={-HX - half} x1={-HX} z0={HZ} z1={HZ + half} y={yS + 0.2} c={C.good} o={corner * pi(8, 0.45)} />
        {/* T-junction: the middle wall's centre line runs half a wall into the long wall */}
        <Strip w={LONG[0]} u0={-1.5} u1={1.5} c={C.blue} o={0.55 * tee} y={yS + 0.1} />
        <Strip w={SHORT[1]} u0={HZ} u1={HZ - 2} c={C.blue} o={0.55 * tee} y={yS + 0.1} />
        <Sq x0={-half} x1={half} z0={HZ - half} z1={HZ} y={yS + 0.2} c={C.load} o={tee} />
        {/* layer view: each layer has its own width, so its own half-width cut at each T */}
        {lift > 0.05
          ? [
              [yTop, T],
              [lift * 0.5 + PH + 0.02, PT],
              [0.32, FT],
            ].flatMap(([y, w], j) =>
              [-HZ, HZ].map((z) => <Sq key={j + "_" + z} x0={-0.15} x1={0.15} z0={z - (z > 0 ? w / 2 : 0)} z1={z + (z > 0 ? 0 : w / 2)} y={y} c={C.load} o={pi(11, 0.4)} />),
            )
          : null}
      </World>
      <Ov>
        <Tag at={pr([0, yTop, 0])} t="two rooms, one wall between" dx={80} dy={-80} c={C.blue} o={win(0, 1) * pi(0, 0.4)} />
        <Tag at={pr([HX + half, yTop, -HZ - half])} t="each wall measured along its outside face" dx={60} dy={-60} c={C.blue} o={win(1, 2) * pi(1, 0.4)} />
        <Tag at={pr([-HX, yTop, HZ])} t="corner counted twice" dx={-60} dy={90} c={C.load} o={win(2, 3) * pi(2, 0.3)} />
        <Tag at={pr([0, yTop, -HZ])} t="T: counted twice too" dx={60} dy={-70} c={C.load} o={win(2, 3) * pi(2, 0.6)} />
        <Ask q="How would you stop counting the corners twice?" o={pi(3, 0.1) * (1 - pi(5, 0.05))} y={780} w={1120} />
        <Tag at={pr([-2, yTop, HZ])} t="long walls: out to out" dx={-60} dy={110} c={C.good} o={win(5, 7) * pi(5, 0.3)} />
        <Tag at={pr([0, yTop, 0.8])} t="short walls: in to in" dx={70} dy={-80} c={C.accent} o={win(5, 7) * pi(5, 0.6)} />
        <Tag at={pr([2.5, yTop, 0])} t="every corner once ✓" dx={60} dy={-90} c={C.good} o={win(6, 7)} />
        <Tag at={pr([-HX, yS, -1])} t="one line through the middle" dx={-60} dy={-80} c={C.accent} o={win(7, 8) * pi(7, 0.3)} />
        <Tag at={pr([-HX + 0.07, yS, HZ - 0.07])} t="inside: counted twice" dx={90} dy={-90} c={C.load} o={corner * pi(8, 0.2)} />
        <Tag at={pr([-HX - 0.07, yS, HZ + 0.07])} t="outside: missed" dx={-60} dy={100} c={C.good} o={corner * pi(8, 0.5)} />
        <Chip x={960} y={300} t="same size → they cancel" c={C.accent} s={28} o={corner * pi(8, 0.8)} />
        <Tag at={pr([0, yS, HZ - 0.07])} t="overlap: half a wall's width" dx={80} dy={-90} c={C.load} o={tee * (1 - pi(10, 0))} />
        <Chip x={960} y={300} t="− ½ width at every T" c={C.load} s={30} o={pi(10, 0.2) * (1 - pi(11, 0.1))} />
        <Tag at={pr([-HX, yTop, HZ])} t="wall" dx={-60} dy={-50} c={C.ink} o={pi(11, 0.5)} />
        <Tag at={pr([-HX, lift * 0.5 + PH, HZ])} t="plinth: wider" dx={-60} dy={-50} c={C.ink} o={pi(11, 0.6)} />
        <Tag at={pr([-HX, 0.3, HZ])} t="foundation: widest" dx={-60} dy={-40} c={C.ink} o={pi(11, 0.7)} />
        <Tag at={pr([0, yTop, HZ])} t="each layer: its own ½-width cut" dx={90} dy={-70} c={C.load} o={pi(11, 0.55)} />
        <Ledger sc="walls" />
      </Ov>
    </>
  );
};

/* ---------- 7 · IS 1200: accuracy and deductions ---------- */

// Plan cut through a wall at an opening: two plaster faces and the edges (jambs).
const PlanCut: React.FC<{o: number; x: number; y: number; title: string; front: "kept" | "cut"; back: "kept" | "cut"; edges: "free" | "paid by other face" | "measured"; note: string; c: string}> = ({o, x, y, title, front, back, edges, note, c}) => {
  if (o <= 0.01) return null;
  const W = 820, x0 = x + 60, x1 = x + W - 60, gx0 = x + W / 2 - 110, gx1 = x + W / 2 + 110, ty = y + 130, by = y + 210;
  const fc = (s: string) => (s === "kept" ? C.good : C.load);
  const ec = edges === "measured" ? C.accent : edges === "free" ? C.faint : C.good;
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={W} height={380} rx={18} fill={C.panel} fillOpacity={0.95} stroke={c} strokeWidth={3} />
      <Tx x={x + 28} y={y + 42} s={20} f="mono" c={c}>{title}</Tx>
      <rect x={x0} y={ty} width={gx0 - x0} height={by - ty} fill="#b9a789" />
      <rect x={gx1} y={ty} width={x1 - gx1} height={by - ty} fill="#b9a789" />
      <Tx x={x + W / 2} y={y + 92} s={20} f="mono" a="middle" c={C.dim}>BACK FACE</Tx>
      <Tx x={x + W / 2} y={y + 250} s={20} f="mono" a="middle" c={C.dim}>FRONT FACE</Tx>
      <line x1={gx0} y1={ty - 8} x2={gx1} y2={ty - 8} stroke={fc(back)} strokeWidth={8} strokeDasharray={back === "cut" ? "14 10" : undefined} />
      <line x1={gx0} y1={by + 8} x2={gx1} y2={by + 8} stroke={fc(front)} strokeWidth={8} strokeDasharray={front === "cut" ? "14 10" : undefined} />
      <line x1={gx0 + 4} y1={ty} x2={gx0 + 4} y2={by} stroke={ec} strokeWidth={8} />
      <line x1={gx1 - 4} y1={ty} x2={gx1 - 4} y2={by} stroke={ec} strokeWidth={8} />
      <Tx x={x + 28} y={y + 300} s={22} c={C.dim}>{`front: ${front === "cut" ? "deducted" : "not deducted"} · back: ${back === "cut" ? "deducted" : "not deducted"} · edges: ${edges}`}</Tx>
      <Tx x={x + 28} y={y + 344} s={26} f="head" w={700} c={c}>{note}</Tx>
    </g>
  );
};

const ISV = {pos: [12.5, 5.2, 13] as V3, look: [1.4, 2.2, 1.2] as V3, fov: 34};

export const P1IS1200: React.FC = () => {
  const {f, at, pi, win} = useS();
  const cam = rig([
    {t: 0, ...ISV},
    {t: at(4, 0), d: 70, pos: [15, 4.8, 6], look: [3.5, 2.6, 0], fov: 32},
    {t: at(5, 0), d: 70, pos: [8.5, 3.8, 11], look: [1.6, 2.0, 1.6], fov: 32},
    {t: at(6, 0), d: 70, pos: [15, 4.8, 6], look: [3.5, 2.6, 0], fov: 32},
    {t: at(9, 0), d: 70, pos: [8.5, 3.8, 11], look: [1.6, 2.0, 1.6], fov: 32},
    {t: at(10, 0), d: 70, pos: [4, 3.8, 12], look: [-1.2, 1.8, 1.6], fov: 34},
    {t: at(11, 0.1), d: 80, ...ISV},
  ], f);
  const pr = projector(cam);
  const z = HZ + 0.17, xr = HX + 0.17;
  const y0 = PH;
  const reads = f < at(1, 0.1) ? "≈ 10 m" : f < at(2, 0.1) ? "10.3047 m" : "10.30 m ✓";
  const allRed = pi(3, 0.3) * (1 - pi(4, 0));
  const vGreen = win(4, 6) + pi(8, 0.1) * (1 - pi(9, 0));
  const edges = win(5, 6) + win(9, 10);
  const wRed = pi(9, 0.2) * (1 - pi(10, 0));
  const dRed = pi(10, 0.2) * (1 - pi(11, 0.2));
  const dEdge = pi(10, 0.4) * (1 - pi(11, 0.2));
  const W = OPS.win, D = OPS.wide, Vn = OPS.vent;
  const jambs = (op: typeof W, c: string, o: number) =>
    o <= 0.01 ? null : (
      <>
        <BoxB a={[op.a0, y0 + op.y0, HZ - 0.16]} b={[op.a0 + 0.04, y0 + op.y1, HZ + 0.16]} c={c} o={o} e={c} ei={0.6} cast={false} />
        <BoxB a={[op.a1 - 0.04, y0 + op.y0, HZ - 0.16]} b={[op.a1, y0 + op.y1, HZ + 0.16]} c={c} o={o} e={c} ei={0.6} cast={false} />
        <BoxB a={[op.a0, y0 + op.y1 - 0.04, HZ - 0.16]} b={[op.a1, y0 + op.y1, HZ + 0.16]} c={c} o={o} e={c} ei={0.6} cast={false} />
        {op.y0 > 0 ? <BoxB a={[op.a0, y0 + op.y0, HZ - 0.16]} b={[op.a1, y0 + op.y0 + 0.04, HZ + 0.16]} c={c} o={o} e={c} ei={0.6} cast={false} /> : null}
      </>
    );
  return (
    <>
      <World cam={cam} sh={16}>
        <Bg />
        <House H={H} />
        <Dim a={[-HX - 0.15, PH + H + 0.5, z]} b={[HX + 0.15, PH + H + 0.5, z]} o={win(0, 3)} />
        <BoxB a={[W.a0, y0 + W.y0, z]} b={[W.a1, y0 + W.y1, z + 0.02]} c={C.load} o={0.6 * Math.max(allRed, wRed)} cast={false} />
        <BoxB a={[D.a0, y0 + D.y0, z]} b={[D.a1, y0 + D.y1, z + 0.02]} c={C.load} o={0.6 * Math.max(allRed, dRed)} cast={false} />
        <BoxB a={[xr, y0 + Vn.y0, Vn.a0]} b={[xr + 0.02, y0 + Vn.y1, Vn.a1]} c={vGreen > allRed ? C.good : C.load} o={0.8 * Math.max(allRed, vGreen)} cast={false} />
        {jambs(W, C.accent, edges)}
        {jambs(D, C.accent, dEdge)}
      </World>
      <Ov>
        <Tag at={pr([0, PH + H + 0.5, z])} t={reads} dx={60} dy={-70} c={f < at(2, 0.1) ? C.load : C.good} o={win(0, 3)} />
        <Say y={740} o={win(0, 1) * pi(0, 0.4)} head="TOO ROUGH" lines={["Small errors pile up."]} c={C.load} />
        <Say y={720} o={win(1, 2) * pi(1, 0.1)} head="TOO FINE" lines={["Millimetres no mason can build.", "Like paise at a shop: too small to count."]} c={C.load} />
        <Say y={740} o={win(2, 3)} head="IS 1200" lines={["Measure to the nearest centimetre."]} />
        <Sheet
          x={98} y={270} w={640} title="EVERY HOLE, SUBTRACTED" c={C.load} o={pi(3, 0.4) * (1 - pi(4, 0))}
          cols={[{t: "OPENING", w: 360}, {t: "DEDUCT", w: 230, a: "end"}]}
          rows={["ventilator", "window, front", "window, back", "window, back", "door, middle", "wide door"].map((t, i) => ({cells: ["− " + t, "…"], o: pi(3, 0.45 + i * 0.05)}))}
        />
        <Tag at={pr([xr, y0 + 2.55, 0])} t="brickwork: small openings not deducted" dx={-60} dy={-110} c={C.good} o={win(4, 5)} />
        <Tag at={pr([W.a1, y0 + W.y1, HZ])} t="edges: sides, top, sill = extra work" dx={-40} dy={-120} c={C.accent} o={win(5, 6)} />
        <Ask q="Small ventilator: deduct its plaster?" o={pi(6, 0.1) * (1 - pi(8, 0.05))} />
        <PlanCut o={win(8, 9)} x={98} y={270} title="SMALL OPENING · like the ventilator" front="kept" back="kept" edges="free" note="Plaster saved ≈ edge work. No deduction." c={C.good} />
        <PlanCut o={win(9, 10)} x={98} y={270} title="MEDIUM OPENING · like this window" front="cut" back="kept" edges="paid by other face" note="Deduct one face. The other pays for the edges." c={C.accent} />
        <PlanCut o={win(10, 11)} x={98} y={270} title="LARGE OPENING · like the wide door" front="cut" back="cut" edges="measured" note="Deduct both faces. Measure the edges separately." c={C.load} />
        <Say o={pi(11, 0.1)} head="THE IDEA" lines={["Never spend more effort measuring", "a thing than it's worth."]} />
        <Ledger sc="is1200" />
      </Ov>
    </>
  );
};

/* ---------- 8 · Recap ---------- */

const RC: {i: number; title: string; lines: string[]}[] = [
  {i: 1, title: "ESTIMATE", lines: ["Probable cost, before building", "Units: m³ · m² · running m · nos · kg"]},
  {i: 2, title: "APPROXIMATE ESTIMATES", lines: ["Plinth area · Cube rate · Service unit", "Bay · Approximate quantity"]},
  {i: 3, title: "DETAILED ESTIMATE", lines: ["Measurement sheet: how much", "Abstract: quantity × rate = amount", "+ contingencies ≈ 3–5% · work-charged ≈ 1.5–2%"]},
  {i: 4, title: "WALLS", lines: ["Long wall = c/c length + width", "Short wall = c/c length − width", "Centre line: − ½ width per T, per layer"]},
  {i: 5, title: "IS 1200", lines: ["Measure to 0.01 m", "Brick, concrete: no deduction ≤ 0.1 m²", "Plaster: ≤ 0.5 m² none · 0.5–3 one face · > 3 both"]},
];

export const P1Recap: React.FC = () => {
  const {f, at, pi} = useS();
  const cam = rig([{t: 0, pos: [5, 10, 24], look: [2.6, 1.6, 0], fov: 34}], f, -0.0001);
  const q1 = pi(6, 0) * (1 - pi(9, 0));
  const q2 = pi(9, 0);
  return (
    <>
      <World cam={cam} sh={18}>
        <Bg />
        <House H={H} roof={pi(0, 0.15, 45)} />
        <Folk p={[1.6, 0, 6.2]} o={pi(0, 0.6)} c={C.accent} />
        <Folk p={[2.3, 0, 6.5]} o={pi(0, 0.6)} c={C.blue} />
      </World>
      <Ov>
        {RC.map((c, k) => {
          const o = pi(c.i, 0, 16) * (1 - pi(k === RC.length - 1 ? 6 : c.i + 1, 0, 12));
          if (o <= 0.01) return null;
          return (
            <g key={c.title} opacity={o}>
              <rect x={98} y={270} width={900} height={110 + c.lines.length * 60} rx={18} fill={C.panel} fillOpacity={0.94} stroke={C.line} strokeWidth={2} />
              <Tx x={128} y={314} s={20} f="mono" c={C.blue}>{c.title}</Tx>
              {c.lines.map((l, j) => <Tx key={l} x={128} y={370 + j * 60} s={j === 0 ? 32 : 26} f={j === 0 ? "head" : "mono"} w={600} c={j === 0 ? C.ink : C.accent} o={pi(c.i, 0.1 + j * 0.15)}>{l}</Tx>)}
            </g>
          );
        })}
        {q1 > 0.01 ? (
          <g opacity={q1}>
            <Ask q="Plaster round a small ventilator: deduct?" o={1} w={900} />
            <Say o={pi(8, 0.05)} y={440} w={900} head="ANSWER" lines={["Not deducted: the edge work costs", "about what it saves."]} c={C.good} />
          </g>
        ) : null}
        {q2 > 0.01 ? (
          <g opacity={q2}>
            <Ask q="Centre line method: what comes off at each T?" o={1} w={900} />
            <Say o={pi(11, 0.02)} y={440} w={900} head="ANSWER" lines={["Half a wall's width, for each layer."]} c={C.good} />
          </g>
        ) : null}
        <Chip x={1560} y={900} t="Next → Unit 2: quantities of structural elements" c={C.good} s={22} o={pi(11, 0.4)} />
        <Ledger sc="recap" />
        {f < 0 ? <Tx x={0} y={0}>{at(0) + clamp01(0)}</Tx> : null}
      </Ov>
    </>
  );
};
